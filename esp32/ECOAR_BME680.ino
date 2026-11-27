#include <Wire.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <EEPROM.h>
#include "bsec.h"
#include "secrets.h"
const uint8_t configuracaoBsec[] = {
  #include "config/generic_33v_3s_4d/bsec_iaq.txt"
};

#define LED_BUILTIN 2
#define TAMANHO_EEPROM (BSEC_MAX_STATE_BLOB_SIZE + 1)

Bsec iaqSensor;
const char* ssid = WIFI_SSID;
const char* senha = WIFI_PASSWORD;
const char* enderecoAPI =
  "https://ecoar-painel-ambiental.onrender.com/api/medicoes";

const unsigned long INTERVALO_ENVIO = 10000;
const unsigned long INTERVALO_SALVAMENTO = 21600000;
unsigned long ultimoEnvio = 0;
unsigned long ultimoSalvamento = 0;
bool estadoSalvoNestaExecucao = false;
uint8_t estadoBsec[BSEC_MAX_STATE_BLOB_SIZE] = {0};
void verificarSensor();
void conectarWifi();
void carregarEstadoBsec();
void salvarEstadoBsec();
void enviarMedicao(
  float temperatura,
  float umidade,
  float resistenciaGases,
  float iaq,
  uint8_t precisaoIaq
);

void setup()
{
  Serial.begin(115200);
  delay(1000);
  pinMode(LED_BUILTIN, OUTPUT);
  digitalWrite(LED_BUILTIN, HIGH);
  Wire.begin(21, 22);
  EEPROM.begin(TAMANHO_EEPROM);
  Serial.println();
  Serial.println("Iniciando o ECOAR com Bosch BSEC...");
  iaqSensor.begin(BME68X_I2C_ADDR_HIGH, Wire);
  verificarSensor();
  iaqSensor.setConfig(configuracaoBsec);
  verificarSensor();
  carregarEstadoBsec();
  bsec_virtual_sensor_t sensores[8] = {
    BSEC_OUTPUT_IAQ,
    BSEC_OUTPUT_RAW_GAS,
    BSEC_OUTPUT_STABILIZATION_STATUS,
    BSEC_OUTPUT_RUN_IN_STATUS,
    BSEC_OUTPUT_SENSOR_HEAT_COMPENSATED_TEMPERATURE,
    BSEC_OUTPUT_SENSOR_HEAT_COMPENSATED_HUMIDITY,
    BSEC_OUTPUT_RAW_TEMPERATURE,
    BSEC_OUTPUT_RAW_HUMIDITY
  };

  iaqSensor.updateSubscription(
    sensores,
    8,
    BSEC_SAMPLE_RATE_LP
  );

  verificarSensor();
  conectarWifi();
  Serial.println("ECOAR iniciado.");
}

void loop()
{
  if (iaqSensor.run())
  {
    float temperatura = iaqSensor.temperature;
    float umidade = iaqSensor.humidity;
    float resistenciaGases =
      iaqSensor.gasResistance / 1000.0;
    float iaq = iaqSensor.iaq;
    uint8_t precisaoIaq = iaqSensor.iaqAccuracy;
    Serial.println("------------------------------");
    Serial.print("Temperatura: ");
    Serial.print(temperatura, 2);
    Serial.println(" C");
    Serial.print("Umidade: ");
    Serial.print(umidade, 2);
    Serial.println(" %");
    Serial.print("Resistencia de gases: ");
    Serial.print(resistenciaGases, 2);
    Serial.println(" kOhm");
    Serial.print("IAQ Bosch BSEC: ");
    Serial.println(iaq, 2);
    Serial.print("Precisao do IAQ: ");
    Serial.println(precisaoIaq);
    Serial.print("Sensor estabilizado: ");
    Serial.println(iaqSensor.stabStatus);
    Serial.print("Aquecimento concluido: ");
    Serial.println(iaqSensor.runInStatus);

    /*
      Salva assim que a precisão chega a 3.
      Depois, atualiza o estado a cada 6 horas.
    */
    bool chegouNaPrecisaoMaxima =
      precisaoIaq == 3 &&
      !estadoSalvoNestaExecucao;
    bool passouIntervaloSalvamento =
      precisaoIaq == 3 &&
      estadoSalvoNestaExecucao &&
      millis() - ultimoSalvamento >=
        INTERVALO_SALVAMENTO;
    if (
      chegouNaPrecisaoMaxima ||
      passouIntervaloSalvamento
    )
    {
      salvarEstadoBsec();
    }
    /*
      A BSEC continua processando aproximadamente
      a cada 3 segundos. O envio ao servidor ocorre
      a cada 10 segundos.
    */
    if (
      ultimoEnvio == 0 ||
      millis() - ultimoEnvio >= INTERVALO_ENVIO
    )
    {
      ultimoEnvio = millis();
      enviarMedicao(
        temperatura,
        umidade,
        resistenciaGases,
        iaq,
        precisaoIaq
      );
    }
  }
  else
  {
    verificarSensor();
  }
}

void conectarWifi()
{
  if (WiFi.status() == WL_CONNECTED)
  {
    return;
  }
  Serial.print("Conectando ao Wi-Fi");
  WiFi.begin(ssid, senha);
  int tentativas = 0;
  while (
    WiFi.status() != WL_CONNECTED &&
    tentativas < 30
  )
  {
    delay(500);
    Serial.print(".");
    tentativas++;
  }

  Serial.println();
  if (WiFi.status() == WL_CONNECTED)
  {
    Serial.println("Wi-Fi conectado!");

    Serial.print("IP do ESP32: ");
    Serial.println(WiFi.localIP());
  }
  else
  {
    Serial.println(
      "Nao foi possivel conectar ao Wi-Fi."
    );
  }
}
void enviarMedicao(
  float temperatura,
  float umidade,
  float resistenciaGases,
  float iaq,
  uint8_t precisaoIaq
)
{
  if (WiFi.status() != WL_CONNECTED)
  {
    conectarWifi();
  }
  if (WiFi.status() != WL_CONNECTED)
  {
    Serial.println(
      "Medicao nao enviada: Wi-Fi desconectado."
    );
    return;
  }

  WiFiClientSecure clienteSeguro;
  clienteSeguro.setInsecure();
  HTTPClient http;
  if (!http.begin(clienteSeguro, enderecoAPI))
  {
    Serial.println(
      "Nao foi possivel iniciar a conexao HTTP."
    );
    return;
  }

  http.addHeader(
    "Content-Type",
    "application/json"
  );
  http.addHeader(
    "X-API-Key",
    API_KEY
  );
  String dados = "{";
  dados += "\"temperature\":";
  dados += String(temperatura, 2);
  dados += ",";
  dados += "\"humidity\":";
  dados += String(umidade, 2);
  dados += ",";
  dados += "\"gas\":";
  dados += String(resistenciaGases, 2);
  dados += ",";
  dados += "\"iaq\":";
  dados += String(iaq, 2);
  dados += ",";
  dados += "\"iaqAccuracy\":";
  dados += String(precisaoIaq);
  dados += "}";
  Serial.print("Enviando para a API: ");
  Serial.println(dados);
  int codigoResposta = http.POST(dados);
  Serial.print("Codigo de resposta da API: ");
  Serial.println(codigoResposta);
  if (codigoResposta > 0)
  {
    Serial.print("Resposta: ");
    Serial.println(http.getString());
  }
  else
  {
    Serial.print("Erro no envio: ");
    Serial.println(
      http.errorToString(codigoResposta)
    );
  }
  http.end();
}
void carregarEstadoBsec()
{
  uint8_t marcador = EEPROM.read(0);
  if (marcador != BSEC_MAX_STATE_BLOB_SIZE)
  {
    Serial.println(
      "Nenhum estado anterior da BSEC encontrado."
    );

    return;
  }

  for (
    uint16_t indice = 0;
    indice < BSEC_MAX_STATE_BLOB_SIZE;
    indice++
  )
  {
    estadoBsec[indice] =
      EEPROM.read(indice + 1);
  }

  iaqSensor.setState(estadoBsec);
  verificarSensor();
  estadoSalvoNestaExecucao = true;
  ultimoSalvamento = millis();
  Serial.println(
    "ESTADO DA BSEC CARREGADO DA MEMORIA."
  );
}

void salvarEstadoBsec()
{
  iaqSensor.getState(estadoBsec);
  verificarSensor();
  EEPROM.write(
    0,
    BSEC_MAX_STATE_BLOB_SIZE
  );

  for (
    uint16_t indice = 0;
    indice < BSEC_MAX_STATE_BLOB_SIZE;
    indice++
  )
  {
    EEPROM.write(
      indice + 1,
      estadoBsec[indice]
    );
  }

  if (EEPROM.commit())
  {
    estadoSalvoNestaExecucao = true;
    ultimoSalvamento = millis();
    Serial.println(
      "ESTADO DA BSEC SALVO NA MEMORIA."
    );
  }
  else
  {
    Serial.println(
      "ERRO AO SALVAR O ESTADO DA BSEC."
    );
  }
}

void verificarSensor()
{
  if (iaqSensor.bsecStatus < BSEC_OK)
  {
    Serial.print("Erro BSEC: ");
    Serial.println(iaqSensor.bsecStatus);
    while (true)
    {
      digitalWrite(
        LED_BUILTIN,
        !digitalRead(LED_BUILTIN)
      );
      delay(100);
    }
  }

  if (iaqSensor.bsecStatus > BSEC_OK)
  {
    Serial.print("Aviso BSEC: ");
    Serial.println(iaqSensor.bsecStatus);
  }
  if (iaqSensor.bme68xStatus < BME68X_OK)
  {
    Serial.print("Erro BME68X: ");
    Serial.println(iaqSensor.bme68xStatus);
    while (true)
    {
      digitalWrite(
        LED_BUILTIN,
        !digitalRead(LED_BUILTIN)
      );
      delay(100);
    }
  }
  if (iaqSensor.bme68xStatus > BME68X_OK)
  {
    Serial.print("Aviso BME68X: ");
    Serial.println(iaqSensor.bme68xStatus);
  }
}

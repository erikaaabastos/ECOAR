# 🌿 ECOAR — Monitoramento Ambiental Interno

O **ECOAR** é um sistema experimental de baixo custo desenvolvido para monitorar condições ambientais em espaços internos, especialmente durante o período de estiagem em Manaus.

O sistema utiliza o sensor ambiental **BME680** e o microcontrolador **ESP32** para coletar temperatura, umidade relativa do ar e resistência do sensor de gases. O algoritmo Bosch BSEC processa essas leituras no ESP32 e fornece um índice de qualidade do ar interno (IAQ). Os resultados são enviados pela rede Wi-Fi para uma API, validados pelo back-end e armazenados no Supabase.

## 🔗 Acesso ao sistema

O painel web do ECOAR está disponível em:

[https://ecoar-painel-ambiental.onrender.com/](https://ecoar-painel-ambiental.onrender.com/)

> Como o sistema utiliza serviços gratuitos de hospedagem, o carregamento inicial pode levar alguns segundos após períodos sem utilização.

## 🖥️ Interface do sistema

A interface web permite acompanhar as condições ambientais atuais, consultar o histórico das medições e analisar as alterações registradas ao longo do tempo.

### Painel principal

O painel apresenta a medição mais recente, incluindo temperatura, umidade relativa do ar, resistência do sensor de gases, IAQ Bosch BSEC, classificação do índice, status do sistema e horário da última atualização.

![Painel principal do ECOAR](imagens/painel-ecoar.png)

### Gráficos das medições

A página de gráficos apresenta o comportamento das variáveis monitoradas durante o período selecionado, facilitando a identificação de mudanças nas condições do ambiente.

![Gráficos das medições do ECOAR](imagens/grafico-ecoar.png)

### Histórico de leituras

O histórico reúne as medições registradas pelo sistema, apresentando temperatura, umidade, resistência do sensor de gases, IAQ Bosch BSEC, classificação, data e horário.

![Histórico de medições do ECOAR](imagens/historico-ecoar.png)

### Sobre o ECOAR

A seção “Sobre” apresenta o objetivo do projeto, os componentes utilizados, o funcionamento da solução e as limitações do IAQ fornecido pela Bosch BSEC.

![Seção sobre o ECOAR](imagens/sobre-ecoar.png)

## 🔌 Protótipo físico

O protótipo é composto pelo sensor ambiental BME680, pelo microcontrolador ESP32, pela protoboard e pelos jumpers de conexão. O BME680 realiza as leituras ambientais, o algoritmo Bosch BSEC fornece o IAQ e o ESP32 transmite os resultados pela rede Wi-Fi para a API do ECOAR.

![Protótipo físico do ECOAR](imagens/prototipo-ecoar.jpg)

## ⚙️ Funcionalidades

- Medição da temperatura do ambiente;
- Medição da umidade relativa do ar;
- Obtenção da resistência do sensor de gases;
- Obtenção do IAQ fornecido pelo algoritmo Bosch BSEC;
- Registro interno da precisão do IAQ em níveis de 0 a 3;
- Envio das leituras pelo ESP32 por meio da rede Wi-Fi;
- Validação das medições no back-end;
- Classificação do IAQ conforme as faixas da Bosch BSEC;
- Indicação de estabilização enquanto a precisão estiver nos níveis 0 ou 1;
- Apresentação da classificação do IAQ a partir do nível 2 de precisão;
- Registro das medições com data e horário;
- Apresentação das condições ambientais atuais;
- Atualização automática da interface a cada 30 segundos;
- Consulta ao histórico de medições;
- Visualização de gráficos das variáveis monitoradas;
- Interface adaptável para computador e celular;
- Armazenamento do estado de aprendizagem da BSEC na memória do ESP32.

As classificações apresentadas pelo sistema são:

- Excelente: IAQ de 0 a 50;
- Bom: IAQ de 51 a 100;
- Levemente poluído: IAQ de 101 a 150;
- Moderadamente poluído: IAQ de 151 a 200;
- Muito poluído: IAQ de 201 a 250;
- Severamente poluído: IAQ de 251 a 350;
- Extremamente poluído: IAQ de 351 a 500.

## 🏢 Possíveis aplicações

O ECOAR pode ser utilizado para o acompanhamento das condições ambientais em diferentes espaços internos, como:

- Residências;
- Salas de aula;
- Escritórios;
- Laboratórios;
- Academias;
- Bibliotecas;
- Ambientes comerciais;
- Locais com permanência prolongada de pessoas.

O sistema auxilia na identificação de alterações de temperatura, umidade, resposta do sensor de gases e IAQ, permitindo acompanhar as condições do ambiente ao longo do tempo.

## 🏗️ Arquitetura do sistema

O fluxo de funcionamento do ECOAR ocorre da seguinte forma:

```text
BME680 → ESP32/BSEC → Wi-Fi → API/Back-end → Supabase → Interface web
```

1. O BME680 coleta temperatura, umidade relativa e resistência do sensor de gases.
2. O algoritmo Bosch BSEC processa as leituras no ESP32 e fornece o IAQ e seu nível de precisão.
3. O ESP32 envia temperatura, umidade, resistência de gases, IAQ e precisão pela rede Wi-Fi.
4. A API valida os valores recebidos e determina a classificação do IAQ conforme as faixas da Bosch BSEC.
5. Enquanto a precisão estiver nos níveis 0 ou 1, o sistema informa que o algoritmo está em estabilização.
6. A partir do nível 2 de precisão, a classificação do IAQ é apresentada na interface.
7. As medições são armazenadas no Supabase com data e horário.
8. A interface web consulta e apresenta os dados registrados.

## 📁 Estrutura do projeto

```text
ECOAR/
├── back-end/
│   ├── src/
│   │   └── server.js
│   ├── .env.example
│   ├── package.json
│   └── package-lock.json
├── esp32/
│   └── ECOAR_BME680/
│       ├── ECOAR_BME680.ino
│       └── secrets.example.h
├── front-end/
│   ├── css/
│   │   └── styles.css
│   ├── js/
│   │   └── app.js
│   └── index.html
├── imagens/
│   ├── grafico-ecoar.png
│   ├── historico-ecoar.png
│   ├── painel-ecoar.png
│   ├── prototipo-ecoar.jpg
│   └── sobre-ecoar.png
├── .gitignore
└── README.md
```

## 🛠️ Tecnologias utilizadas

### Hardware

- ESP32;
- Sensor ambiental BME680;
- Protoboard;
- Jumpers;
- Cabo USB.

### Software

- Arduino IDE;
- Biblioteca Bosch BSEC;
- Biblioteca EEPROM do ESP32;
- HTML;
- CSS;
- JavaScript;
- Node.js;
- Express;
- Supabase;
- Render;
- GitHub.

## 💾 Banco de dados

O armazenamento das medições é realizado no **Supabase**, um serviço de banco de dados online. Cada registro mantém:

- Temperatura;
- Umidade relativa do ar;
- Resistência do sensor de gases;
- IAQ fornecido pela Bosch BSEC;
- Precisão do IAQ, de 0 a 3;
- Classificação do IAQ;
- Data e horário da medição.

A precisão permanece armazenada para controle técnico do funcionamento do algoritmo, embora a interface priorize a apresentação da classificação do IAQ.

## 🚀 Execução local

### Pré-requisitos

Para executar o sistema localmente, são necessários:

- Node.js;
- npm;
- Arduino IDE;
- Placa ESP32 configurada na Arduino IDE;
- Biblioteca BSEC Software Library da Bosch Sensortec;
- Credenciais de acesso ao Supabase;
- Rede Wi-Fi para comunicação do ESP32.

### Back-end

Clone o repositório:

```bash
git clone https://github.com/erikaaabastos/ECOAR.git
```

Entre na pasta do back-end:

```bash
cd ECOAR/back-end
```

Instale as dependências:

```bash
npm install
```

Configure as variáveis de ambiente no arquivo `.env`:

```env
SUPABASE_URL=sua_url_do_supabase
SUPABASE_SERVICE_ROLE_KEY=sua_chave_do_supabase
ESP32_API_KEY=sua_chave_da_api
```

Inicie o servidor:

```bash
npm start
```

No PowerShell, caso a execução de `npm.ps1` esteja bloqueada, utilize:

```powershell
npm.cmd start
```

A aplicação local poderá ser acessada em:

```text
http://localhost:3000
```

### ESP32

No projeto do ESP32, crie o arquivo `secrets.h` com as informações da rede e da API:

```cpp
#define WIFI_SSID "nome_da_rede"
#define WIFI_PASSWORD "senha_da_rede"
#define API_KEY "chave_da_api"
```

Depois:

1. Conecte o ESP32 ao computador;
2. Abra o código na Arduino IDE;
3. Selecione a placa e a porta correspondentes;
4. Compile e envie o código;
5. Abra o Monitor Serial na velocidade de 115200 baud;
6. Verifique a conexão Wi-Fi e o envio das medições para a API.

> Os arquivos `.env` e `secrets.h` possuem informações confidenciais e não devem ser publicados no repositório.

## 💰 Custo do protótipo

O protótipo foi desenvolvido com componentes de baixo custo e fácil integração. O valor total aproximado dos materiais utilizados foi de **R$ 222,60**, considerando o ESP32, o sensor BME680, a protoboard, o cabo USB e os componentes de conexão.

## ⚠️ Limitações

O IAQ apresentado pelo ECOAR é fornecido pelo algoritmo Bosch BSEC a partir das leituras do BME680. O índice depende do período de estabilização e aprendizagem do algoritmo, e sua precisão interna é indicada em níveis de 0 a 3.

Enquanto a precisão estiver nos níveis 0 ou 1, o sistema informa que o algoritmo está em estabilização. A classificação passa a ser apresentada a partir do nível 2.

O sistema:

- Não identifica gases específicos;
- Não realiza medição direta de dióxido de carbono;
- Não mede material particulado;
- Não apresenta diagnóstico médico;
- Não substitui equipamentos profissionais de análise ambiental;
- Não utiliza a pressão atmosférica na análise ou na classificação;
- Possui finalidade acadêmica, informativa e experimental.

## 👩‍💻 Integrantes

- Érika Bastos de Vasconcelos;
- Sheila Bianca de Carvalho Freitas.

## 👩‍🏫 Orientação

**Profa. MBA Luana Leal**

## 📚 Contexto acadêmico

Projeto desenvolvido como parte do Trabalho de Conclusão de Curso, com o objetivo de propor uma solução acessível para o acompanhamento das condições ambientais em ambientes internos de Manaus.

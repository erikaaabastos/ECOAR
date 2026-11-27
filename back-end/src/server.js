require("dotenv").config();

const express = require("express");
const path = require("path");
const { createClient } = require("@supabase/supabase-js");

const app = express();
const PORTA = process.env.PORT || process.env.PORTA || 3000;

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseChave = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseChave) {
  console.error("As credenciais do Supabase não foram configuradas.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseChave, {
  auth: {
    persistSession: false,
    autoRefreshToken: false
  }
});

app.use(express.json());

function validarChaveESP32(req, res, next) {
  const chaveRecebida = req.get("x-api-key");
  const chaveCorreta = process.env.ESP32_API_KEY;

  if (!chaveCorreta || chaveRecebida !== chaveCorreta) {
    return res.status(401).json({
      erro: "Acesso não autorizado."
    });
  }

  next();
}

app.use(express.static(path.join(__dirname, "../../front-end")));

/*
  Classificação oficial do IAQ fornecido pela Bosch BSEC.

  0 a 50: excelente
  51 a 100: boa
  101 a 150: levemente poluída
  151 a 200: moderadamente poluída
  201 a 250: muito poluída
  251 a 350: severamente poluída
  351 a 500: extremamente poluída

  Temperatura, umidade e resistência de gases não participam
  da classificação.
*/
function classificarIAQ(iaq, precisaoIaq) {
  if (precisaoIaq <= 1) {
    return "stabilizing";
  }

  if (iaq <= 50) {
    return "excellent";
  }

  if (iaq <= 100) {
    return "good";
  }

  if (iaq <= 150) {
    return "lightly_polluted";
  }

  if (iaq <= 200) {
    return "moderately_polluted";
  }

  if (iaq <= 250) {
    return "heavily_polluted";
  }

  if (iaq <= 350) {
    return "severely_polluted";
  }

  return "extremely_polluted";
}

function formatarMedicao(medicao) {
  const iaq = Number(medicao.iaq);
  const precisaoIaq = Number(medicao.precisao_iaq);

  return {
    id: medicao.id,
    timestamp: medicao.data_hora,
    temperature: medicao.temperatura,
    humidity: medicao.umidade,
    gas: medicao.resistencia_gases,
    iaq,
    iaqAccuracy: precisaoIaq,
    classification: classificarIAQ(iaq, precisaoIaq)
  };
}

// Recebe as medições enviadas pelo ESP32
app.post(
  "/api/medicoes",
  validarChaveESP32,
  async (req, res) => {
    try {
      const temperatura = Number(req.body.temperature);
      const umidade = Number(req.body.humidity);
      const resistenciaGases = Number(req.body.gas);
      const iaq = Number(req.body.iaq);
      const precisaoIaq = Number(req.body.iaqAccuracy);

      if (
        !Number.isFinite(temperatura) ||
        !Number.isFinite(umidade) ||
        !Number.isFinite(resistenciaGases) ||
        !Number.isFinite(iaq) ||
        !Number.isInteger(precisaoIaq)
      ) {
        return res.status(400).json({
          erro:
            "Temperatura, umidade, resistência de gases, IAQ e precisão do IAQ são obrigatórios."
        });
      }

      if (
        temperatura < -40 ||
        temperatura > 85 ||
        umidade < 0 ||
        umidade > 100 ||
        resistenciaGases <= 0 ||
        iaq < 0 ||
        iaq > 500 ||
        precisaoIaq < 0 ||
        precisaoIaq > 3
      ) {
        return res.status(400).json({
          erro: "A medição recebida possui valores inválidos."
        });
      }

      const classificacao = classificarIAQ(iaq, precisaoIaq);
      const dataHora = new Date().toISOString();

      const { data, error } = await supabase
        .from("medicoes")
        .insert({
          temperatura,
          umidade,
          resistencia_gases: resistenciaGases,
          iaq,
          precisao_iaq: precisaoIaq,
          classificacao,
          data_hora: dataHora
        })
        .select()
        .single();

      if (error) {
        console.error("Erro ao salvar medição:", error.message);

        return res.status(500).json({
          erro: "Não foi possível salvar a medição."
        });
      }

      return res.status(201).json(formatarMedicao(data));
    } catch (erro) {
      console.error("Erro inesperado:", erro);

      return res.status(500).json({
        erro: "Ocorreu um erro interno no servidor."
      });
    }
  }
);

// Retorna a medição mais recente
app.get("/api/medicoes/atual", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("medicoes")
      .select("*")
      .order("data_hora", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error("Erro ao consultar medição:", error.message);

      return res.status(500).json({
        erro: "Não foi possível consultar a medição."
      });
    }

    if (!data) {
      return res.status(404).json({
        erro: "Nenhuma medição foi registrada."
      });
    }

    return res.json(formatarMedicao(data));
  } catch (erro) {
    console.error("Erro inesperado:", erro);

    return res.status(500).json({
      erro: "Ocorreu um erro interno no servidor."
    });
  }
});

// Retorna as 1000 medições mais recentes em ordem cronológica
app.get("/api/medicoes", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("medicoes")
      .select("*")
      .order("data_hora", { ascending: false })
      .limit(1000);

    if (error) {
      console.error("Erro ao consultar histórico:", error.message);

      return res.status(500).json({
        erro: "Não foi possível consultar o histórico."
      });
    }

    const resultado = (data || [])
      .slice()
      .reverse()
      .map(formatarMedicao);

    return res.json({
      total: resultado.length,
      readings: resultado
    });
  } catch (erro) {
    console.error("Erro inesperado:", erro);

    return res.status(500).json({
      erro: "Ocorreu um erro interno no servidor."
    });
  }
});

// Verifica se a API está funcionando
app.get("/api/saude", (req, res) => {
  res.json({
    status: "ok",
    sistema: "ECOAR",
    calculoIAQ: "Bosch BSEC no ESP32",
    classificacao: "Faixas do IAQ Bosch BSEC",
    bancoDeDados: "Supabase",
    dataHora: new Date().toISOString()
  });
});

app.listen(PORTA, "0.0.0.0", () => {
  console.log("------------------------------------");
  console.log("Servidor do ECOAR iniciado.");
  console.log(`Abra no navegador: http://localhost:${PORTA}`);
  console.log("IAQ e classificação: Bosch BSEC");
  console.log("Banco de dados: Supabase");
  console.log("------------------------------------");
});

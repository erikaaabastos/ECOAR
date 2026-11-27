"use strict";

(() => {
  const $ = (id) => document.getElementById(id);

  const labels = {
    stabilizing: "Aguardando estabilização",
    excellent: "Excelente",
    good: "Bom",
    lightly_polluted: "Levemente poluído",
    moderately_polluted: "Moderadamente poluído",
    heavily_polluted: "Muito poluído",
    severely_polluted: "Severamente poluído",
    extremely_polluted: "Extremamente poluído"
  };

  const definitions = {
    temperature: {
      name: "Temperatura",
      unit: "°C",
      hint: "Leitura de temperatura do ambiente"
    },
    humidity: {
      name: "Umidade",
      unit: "%",
      hint: "Leitura de umidade relativa do ar"
    },
    gas: {
      name: "Resistência de gases",
      unit: "kΩ",
      hint: "Resposta elétrica · não é concentração"
    },
    iaq: {
      name: "IAQ Bosch BSEC",
      unit: "/ 500",
      hint: "Índice Bosch BSEC · menor é melhor"
    }
  };

  let readings = [];
  let filtered = [];
  let page = 1;
  let busy = false;

  const pageSize = 10;

  function fmt(numero, casas = 1) {
    return Number(numero).toLocaleString("pt-BR", {
      minimumFractionDigits: casas,
      maximumFractionDigits: casas
    });
  }

  function formatarData(data) {
    return new Date(data).toLocaleString("pt-BR");
  }

  function badge(status) {
    const simbolos = {
      stabilizing: "⏳",
      excellent: "✓",
      good: "✓",
      lightly_polluted: "!",
      moderately_polluted: "⚠",
      heavily_polluted: "⚠",
      severely_polluted: "⚠",
      extremely_polluted: "⚠"
    };

    const classe = labels[status] ? status : "neutral";
    const simbolo = simbolos[status] || "•";
    const texto = labels[status] || "Não classificado";

    return `
      <span class="badge ${classe}">
        ${simbolo} ${texto}
      </span>
    `;
  }

  function anunciar(mensagem) {
    $("announcer").textContent = mensagem;
  }

  async function buscarAPI(endereco) {
    const resposta = await fetch(endereco, {
      headers: {
        Accept: "application/json"
      },
      cache: "no-store"
    });

    if (!resposta.ok) {
      const dadosErro = await resposta.json().catch(() => ({}));
      throw new Error(dadosErro.erro || "Não foi possível acessar a API.");
    }

    return resposta.json();
  }

  function mostrarSemLeituras() {
    $("last-reading").textContent = "Aguardando";
    $("environment-title").textContent = "Sem leituras";
    $("environment-description").textContent = "Ligue o ESP32 para iniciar o monitoramento.";
    $("hero-iaq").textContent = "—";

    $("metrics").innerHTML = Object.values(definitions)
      .map(
        (indicador) => `
          <article class="metric-card">
            <h3>${indicador.name}</h3>
            <p class="metric-value">— <span>${indicador.unit}</span></p>
            <p>${indicador.hint}</p>
          </article>
        `
      )
      .join("");

    $("accuracy-alert").hidden = true;
  }

  function atualizarLeituraAtual() {
    const leitura = readings.at(-1);

    if (!leitura) {
      mostrarSemLeituras();
      return;
    }

    const status = leitura.classification;
    const precisao = Number(leitura.iaqAccuracy ?? 0);

    $("last-reading").textContent = formatarData(leitura.timestamp);
    $("last-reading").dateTime = leitura.timestamp;
    $("environment-title").textContent = labels[status] || "IAQ não classificado";
    
    const descricoes = {
      stabilizing: "O algoritmo Bosch BSEC está estabilizando.",
      excellent: "IAQ classificado como excelente.",
      good: "IAQ classificado como bom.",
      lightly_polluted: "IAQ classificado como levemente poluído.",
      moderately_polluted: "IAQ classificado como moderadamente poluído.",
      heavily_polluted: "IAQ classificado como muito poluído.",
      severely_polluted: "IAQ classificado como severamente poluído.",
      extremely_polluted: "IAQ classificado como extremamente poluído."
      };

    $("environment-description").textContent = descricoes[status] || "Classificação indisponível.";
    $("hero-iaq").textContent = fmt(leitura.iaq, 2);

    const valores = {
      temperature: leitura.temperature,
      humidity: leitura.humidity,
      gas: leitura.gas,
      iaq: leitura.iaq
    };

    $("metrics").innerHTML = Object.entries(definitions)
      .map(([chave, indicador]) => {
        const classificacao = chave === "iaq" ? badge(status) : "";
        let complemento = indicador.hint;

        if (chave === "iaq" && precisao <= 1) {
          complemento = "Aguardando estabilização do algoritmo";
        }
        if (chave === "iaq" && precisao === 2) {
          complemento = "Precisão intermediária: 2/3";
        }

        return `
          <article class="metric-card">
            <h3>${indicador.name}</h3>
            <p class="metric-value">
              ${fmt(valores[chave], chave === "iaq" ? 2 : 1)}
              <span>${indicador.unit}</span>
            </p>
            ${classificacao}
            <p>${complemento}</p>
          </article>
        `;
      })
      .join("");

    atualizarAlertas(leitura);
  }

function atualizarAlertas(leitura) {
  const precisao = Number(leitura.iaqAccuracy ?? 0);
  const areaAviso = $("accuracy-alert");

  if (precisao >= 2) {
    areaAviso.hidden = true;
    $("alerts").innerHTML = "";
    return;
  }

  areaAviso.hidden = false;
  $("alerts").innerHTML =
    "<p>O algoritmo Bosch BSEC está em estabilização. Aguarde para visualizar a classificação do IAQ.</p>";
}

  function aplicarFiltros(reiniciarPagina = true) {
    let inicio = 0;
    let fim = Date.now();
    let erro = "";

    const periodo = $("period").value;
    $("custom-dates").hidden = periodo !== "custom";

    if (periodo === "today") {
      const hoje = new Date();
      hoje.setHours(0, 0, 0, 0);
      inicio = hoje.getTime();
    } else if (periodo === "custom") {
      if (!$("start").value || !$("end").value) {
        erro = "Escolha a data inicial e a data final.";
      } else {
        inicio = new Date(`${$("start").value}T00:00:00`).getTime();

        const dataFinal = new Date(`${$("end").value}T00:00:00`);
        dataFinal.setDate(dataFinal.getDate() + 1);
        fim = dataFinal.getTime() - 1;

        if (inicio > fim) {
          erro = "A data inicial deve ser anterior ou igual à data final.";
        }
      }
    } else {
      inicio = fim - Number(periodo) * 24 * 60 * 60 * 1000;
    }

    $("filter-error").textContent = erro;

    const classificacao = $("classification").value;

    filtered = erro
      ? []
      : readings.filter((leitura) => {
          const horario = new Date(leitura.timestamp).getTime();
          const dentroDoPeriodo = horario >= inicio && horario <= fim;
          const classificacaoCorreta =
            classificacao === "all" || leitura.classification === classificacao;

          return dentroDoPeriodo && classificacaoCorreta;
        });

    if (reiniciarPagina) {
      page = 1;
    }

    const totalPaginas = Math.max(1, Math.ceil(filtered.length / pageSize));
    page = Math.min(page, totalPaginas);

    renderizarGrafico();
    renderizarTabela();
  }

  function renderizarGrafico() {
    const chave = $("metric").value;
    const indicador = definitions[chave];

    if (filtered.length === 0) {
      $("chart").innerHTML = `
        <p class="muted">Nenhuma leitura encontrada neste período.</p>
      `;
      $("chart-summary").textContent = "";
      return;
    }

    const valores = filtered.map((leitura) => Number(leitura[chave]));
    const minimo = Math.min(...valores);
    const maximo = Math.max(...valores);
    const media =
      valores.reduce((total, valor) => total + valor, 0) / valores.length;

    const margem = chave === "iaq" ? 10 : 3;
    const limiteInferior = Math.max(0, Math.floor(minimo - margem));
    const limiteSuperior = Math.max(
      limiteInferior + 1,
      Math.ceil(maximo + margem)
    );

    const esquerda = 55;
    const direita = 895;
    const topo = 15;
    const base = 208;

    const primeiroHorario = new Date(filtered[0].timestamp).getTime();
    const ultimoHorario = new Date(filtered.at(-1).timestamp).getTime();

    function posicaoX(leitura) {
      if (primeiroHorario === ultimoHorario) {
        return (esquerda + direita) / 2;
      }

      const horario = new Date(leitura.timestamp).getTime();

      return (
        esquerda +
        ((horario - primeiroHorario) /
          (ultimoHorario - primeiroHorario)) *
          (direita - esquerda)
      );
    }

    function posicaoY(valor) {
      return (
        base -
        ((valor - limiteInferior) /
          (limiteSuperior - limiteInferior)) *
          (base - topo)
      );
    }

    const pontos = filtered
      .map((leitura) => {
        const x = posicaoX(leitura).toFixed(2);
        const y = posicaoY(Number(leitura[chave])).toFixed(2);
        return `${x},${y}`;
      })
      .join(" ");

    let linhas = "";

    for (let i = 0; i < 5; i++) {
      const valor =
        limiteInferior +
        ((limiteSuperior - limiteInferior) * i) / 4;

      linhas += `
        <line
          x1="${esquerda}"
          x2="${direita}"
          y1="${posicaoY(valor)}"
          y2="${posicaoY(valor)}"
          stroke="#e2e9e2"
        />
        <text
          x="44"
          y="${posicaoY(valor) + 4}"
          text-anchor="end"
        >
          ${fmt(valor, 0)}
        </text>
      `;
    }

    function rotuloHorario(horario) {
      if ($("period").value === "today") {
        return new Date(horario).toLocaleTimeString("pt-BR", {
          hour: "2-digit",
          minute: "2-digit"
        });
      }

      return new Date(horario).toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit"
      });
    }

    const pontoUnico =
      filtered.length === 1
        ? `
          <circle
            cx="${posicaoX(filtered[0])}"
            cy="${posicaoY(valores[0])}"
            r="5"
            fill="#22714f"
          />
        `
        : "";

    $("chart").innerHTML = `
      <svg
        viewBox="0 0 920 250"
        role="img"
        aria-labelledby="svg-title svg-desc"
      >
        <title id="svg-title">Evolução de ${indicador.name}</title>
        <desc id="svg-desc">
          ${filtered.length} leituras. Valor mínimo ${fmt(minimo)},
          valor máximo ${fmt(maximo)} ${indicador.unit}.
        </desc>
        ${linhas}
        <polyline
          points="${pontos}"
          fill="none"
          stroke="#22714f"
          stroke-width="3"
          stroke-linejoin="round"
        />
        ${pontoUnico}
        <text x="${esquerda}" y="238">
          ${rotuloHorario(primeiroHorario)}
        </text>
        <text x="${direita}" y="238" text-anchor="end">
          ${rotuloHorario(ultimoHorario)}
        </text>
      </svg>
    `;

    $("chart-summary").textContent =
      `${indicador.name} (${indicador.unit}) · ` +
      `Mínima: ${fmt(minimo)} · Média: ${fmt(media)} · ` +
      `Máxima: ${fmt(maximo)} · ${filtered.length} leituras.`;
  }

  function renderizarTabela() {
    const ordenadas = filtered.slice().reverse();
    const inicio = (page - 1) * pageSize;
    const fim = page * pageSize;
    const paginaAtual = ordenadas.slice(inicio, fim);

    $("count").textContent = `${filtered.length} leituras`;

    if (paginaAtual.length === 0) {
      $("rows").innerHTML = `
        <tr>
          <td colspan="6">Nenhuma leitura encontrada.</td>
        </tr>
      `;
    } else {
      $("rows").innerHTML = paginaAtual
        .map((leitura) => {
          return `
            <tr>
              <td>${formatarData(leitura.timestamp)}</td>
              <td>${fmt(leitura.temperature)} °C</td>
              <td>${fmt(leitura.humidity)} %</td>
              <td>${fmt(leitura.gas)} kΩ</td>
              <td>${fmt(leitura.iaq, 2)}</td>
              <td>${badge(leitura.classification)}</td>
            </tr>
          `;
        })
        .join("");
    }

    const totalPaginas = Math.ceil(filtered.length / pageSize);

    $("page-info").textContent =
      filtered.length > 0
        ? `Página ${page} de ${totalPaginas}`
        : "0 leituras";

    $("prev").disabled = page <= 1;
    $("next").disabled = page * pageSize >= filtered.length;
  }

  async function atualizarDados(atualizacaoManual = false) {
    if (busy) {
      return;
    }

    busy = true;
    $("refresh").disabled = true;
    $("refresh").textContent = "Atualizando…";

    try {
      const dados = await buscarAPI("/api/medicoes");
      readings = Array.isArray(dados.readings) ? dados.readings : [];

      atualizarLeituraAtual();
      aplicarFiltros(false);

      $("connection").textContent =
        readings.length > 0
          ? "API conectada · atualização a cada 30 s"
          : "API conectada · aguardando ESP32";

      if (atualizacaoManual) {
        const leituraAtual = readings.at(-1);

        anunciar(
          leituraAtual
            ? `Leituras atualizadas. Classificação atual do IAQ: ${
                labels[leituraAtual.classification] || "não classificada"
              }.`
            : "Ainda não existem leituras."
        );
      }
    } catch (erro) {
      $("connection").textContent = "Sem conexão com a API";
      anunciar(erro.message);
    } finally {
      busy = false;
      $("refresh").disabled = false;
      $("refresh").textContent = "↻ Atualizar leitura";
    }
  }

  $("refresh").addEventListener("click", () => {
    atualizarDados(true);
  });

  $("filters").addEventListener("submit", (evento) => {
    evento.preventDefault();
  });

  $("filters").addEventListener("change", () => {
    aplicarFiltros();
    anunciar(`${filtered.length} leituras encontradas.`);
  });

  $("filters").addEventListener("reset", () => {
    setTimeout(() => {
      aplicarFiltros();
      anunciar("Filtros limpos.");
    }, 0);
  });

  $("metric").addEventListener("change", renderizarGrafico);

  $("prev").addEventListener("click", () => {
    page -= 1;
    renderizarTabela();
  });

  $("next").addEventListener("click", () => {
    page += 1;
    renderizarTabela();
  });

  function atualizarNavegacao() {
    document.querySelectorAll("nav a").forEach((link) => {
      if (link.hash === (location.hash || "#painel")) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  window.addEventListener("hashchange", atualizarNavegacao);

  atualizarNavegacao();
  mostrarSemLeituras();
  aplicarFiltros();
  atualizarDados();

  setInterval(() => {
    if (!document.hidden) {
      atualizarDados();
    }
  }, 30000);
})();

# Retinova · Demo de interface

Demonstração web do fluxo de triagem do Retinova: consentimento, captura guiada, checagem de qualidade, classificação e decisão conformal que sabe dizer **não sei**.

**Demo online:** <https://jneves07.github.io/Retinova-Demo/>

## O que a demo mostra

- Consentimento explícito antes da captura.
- Seis amostras simuladas com controle de qualidade.
- Regra conformal por classe: `p_k >= 1 - qhat_k`.
- Resultado único quando uma classe decide; conjunto de candidatos ou não sei quando não há confiança.
- Portão de qualidade que converte um desfecho Ok em não sei quando a imagem não passa no controle.
- Histórico local, filtros e fila do especialista.
- Exportação CSV e sincronização simulada.

Esta é uma demonstração de interface. Não é dispositivo médico, não faz diagnóstico e não substitui avaliação oftalmológica. As probabilidades são fixas por amostra para mostrar o comportamento da regra conformal. O modelo incluído no protótipo real ainda não foi treinado e sempre responde não sei.

## Executar localmente

```bash
python -m http.server 8000
# abra http://127.0.0.1:8000
```

## Testes do núcleo

```bash
node --test tests/core.test.mjs
```

São 12 testes cobrindo decisão única, conjunto de candidatos, conjunto vazio, normalização, limiar exato, portão de qualidade e formatação.

## Estrutura

```text
index.html
assets/css/style.css
assets/js/core.js       # regra conformal e formatação
assets/js/app.js        # fluxo, captura, histórico e especialista
tests/core.test.mjs
```

O código principal do Retinova permanece em repositório privado. Este repositório publica apenas a demo estática.

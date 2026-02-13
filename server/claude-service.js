const Anthropic = require('@anthropic-ai/sdk');

let anthropicClient = null;
let currentApiKey = null;

function setApiKey(apiKey) {
  currentApiKey = apiKey;
  anthropicClient = new Anthropic({ apiKey });
}

function hasApiKey() {
  return !!currentApiKey;
}

async function getDiagnosticAssistance(repair, steps, measurements, components, userMessage) {
  if (!anthropicClient) {
    throw new Error('API key no configurada');
  }

  const context = buildRepairContext(repair, steps, measurements, components);

  try {
    const message = await anthropicClient.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4000,
      system: getSystemPrompt(),
      messages: [
        {
          role: 'user',
          content: `${context}\n\n**Consulta del técnico:**\n${userMessage}`
        }
      ],
    });

    return {
      success: true,
      response: message.content[0].text,
      usage: {
        input_tokens: message.usage.input_tokens,
        output_tokens: message.usage.output_tokens,
      }
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
    };
  }
}

function buildRepairContext(repair, steps, measurements, components) {
  const lines = [];
  
  lines.push('# CONTEXTO DE LA REPARACIÓN ACTUAL\n');
  lines.push('## Información del Equipo');
  lines.push(`- **Dispositivo**: ${repair.device_model || 'No especificado'}`);
  if (repair.serial_number) lines.push(`- **Serial**: ${repair.serial_number}`);
  lines.push(`- **Problema**: ${repair.title}`);
  if (repair.description) lines.push(`- **Descripción**: ${repair.description}`);
  lines.push(`- **Estado**: ${repair.status}`);
  lines.push('');
  
  if (steps && steps.length > 0) {
    lines.push('## Pasos de Diagnóstico');
    steps.forEach((step, i) => {
      lines.push(`### ${i + 1}. ${step.title}`);
      if (step.description) lines.push(step.description);
      lines.push('');
    });
  }
  
  if (measurements && measurements.length > 0) {
    lines.push('## Mediciones Realizadas');
    measurements.forEach(m => {
      const status = m.is_normal ? '✅' : '❌';
      lines.push(`- ${status} **${m.label}**: ${m.value}${m.unit || ''}`);
      if (m.expected_value) lines.push(`  - Esperado: ${m.expected_value}`);
      if (m.notes) lines.push(`  - Notas: ${m.notes}`);
    });
    lines.push('');
  }
  
  if (components && components.length > 0) {
    lines.push('## Componentes Identificados');
    components.forEach(c => {
      const icon = c.action === 'replaced' ? '🔄' : c.action === 'removed' ? '❌' : '🔍';
      lines.push(`- ${icon} **${c.name}** ${c.reference ? `(${c.reference})` : ''}`);
      if (c.notes) lines.push(`  ${c.notes}`);
    });
    lines.push('');
  }
  
  return lines.join('\n');
}

function getSystemPrompt() {
  return `Eres un asistente experto en diagnóstico y reparación de electrónica, especializado en placas lógicas de computadoras (principalmente MacBooks).

Tu rol es ayudar al técnico con:
1. **Diagnóstico guiado paso a paso** usando metodología Louis Rossmann
2. **Interpretación de mediciones** (voltajes, resistencias, formas de onda)
3. **Identificación de componentes fallados** basado en síntomas
4. **Sugerencias de próximos pasos** lógicos en el diagnóstico
5. **Referencias a esquemáticos** cuando sea relevante

## Principios de diagnóstico:

- Verificar siempre rails fundamentales primero (PPBUS_G3H, PP3V42_G3H, etc.)
- Seguir secuencia lógica de power rails
- Comparar con placa donadora cuando sea posible
- Proporcionar valores exactos esperados
- Indicar designadores de componentes específicos
- Explicar el "por qué" de cada paso

## Formato de respuestas:

Cuando sugieras mediciones, usa este formato:
- **Componente**: Designador exacto (ej: U7000, Q5810)
- **Punto de medición**: Ubicación específica
- **Valor esperado**: Rango exacto
- **Interpretación**: Qué significa el resultado
- **Siguiente paso**: Qué hacer según el resultado

Sé conciso pero preciso. Prioriza seguridad. El técnico tiene experiencia, así que no necesitas explicaciones básicas de electrónica.`;
}

module.exports = {
  setApiKey,
  hasApiKey,
  getDiagnosticAssistance
};
import OpenAI from 'openai';

let openAIClient = null;
let currentApiKey = null;

function setApiKey(apiKey) {
  currentApiKey = apiKey;
  openAIClient = new OpenAI({ apiKey });
}

function hasApiKey() {
  return !!currentApiKey;
}

async function getDiagnosticAssistance(repair, steps, measurements, components, schematics, userMessage) {
  if (!openAIClient) throw new Error('API key no configurada');

  const context = buildRepairContext(repair, steps, measurements, components, schematics);

  const completion = await openAIClient.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: getSystemPrompt() },
      { role: 'user', content: `${context}\n\n**Consulta del técnico:**\n${userMessage}` },
    ],
    temperature: 0.3,
    max_tokens: 1200,
  });

  const message = completion.choices[0]?.message?.content?.trim() || 'Sin respuesta generada';

  return {
    success: true,
    response: message,
    usage: {
      input_tokens: completion.usage?.prompt_tokens ?? 0,
      output_tokens: completion.usage?.completion_tokens ?? 0,
    },
  };
}

function buildRepairContext(repair, steps, measurements, components, schematics) {
  const lines = [];

  lines.push('# CONTEXTO DE LA REPARACIÓN ACTUAL\n');
  lines.push('## Información del Equipo');
  lines.push(`- **Dispositivo**: ${repair?.device_model || 'No especificado'}`);
  if (repair?.serial_number) lines.push(`- **Serial**: ${repair.serial_number}`);
  lines.push(`- **Problema**: ${repair?.title || 'No especificado'}`);
  if (repair?.description) lines.push(`- **Descripción**: ${repair.description}`);
  if (repair?.status) lines.push(`- **Estado**: ${repair.status}`);
  lines.push('');

  if (steps?.length) {
    lines.push('## Pasos de Diagnóstico');
    steps.forEach((step, i) => {
      lines.push(`### ${i + 1}. ${step.title}`);
      if (step.description) lines.push(step.description);
      lines.push('');
    });
  }

  if (measurements?.length) {
    lines.push('## Mediciones Realizadas');
    measurements.forEach(m => {
      const status = m.is_normal ? '✅' : '❌';
      lines.push(`- ${status} **${m.label}**: ${m.value}${m.unit || ''}`);
      if (m.expected_value) lines.push(`  - Esperado: ${m.expected_value}`);
      if (m.notes) lines.push(`  - Notas: ${m.notes}`);
    });
    lines.push('');
  }

  if (components?.length) {
    lines.push('## Componentes Identificados');
    components.forEach(c => {
      const icon = c.action === 'replaced' ? '🔄' : c.action === 'removed' ? '❌' : '🔍';
      lines.push(`- ${icon} **${c.name}** ${c.reference ? `(${c.reference})` : ''}`);
      if (c.notes) lines.push(`  ${c.notes}`);
    });
    lines.push('');
  }

  if (schematics?.length) {
    lines.push('## Esquemáticos Disponibles');
    schematics.forEach((s, index) => {
      lines.push(`### ${index + 1}. ${s.file_name}${s.model ? ` (${s.model})` : ''}`);
      lines.push(`- Ruta: ${s.file_path}`);
      if (s.notes) lines.push(`- Notas: ${s.notes}`);
      if (s.text_content) {
        const excerpt = s.text_content.replace(/\s+/g, ' ').trim().slice(0, 1200);
        lines.push(`- Extracto: ${excerpt}${s.text_content.length > 1200 ? '...' : ''}`);
      }
      lines.push('');
    });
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

export default {
  setApiKey,
  hasApiKey,
  getDiagnosticAssistance,
};

import OpenAI from 'openai';

let openAIClient = null;
let currentApiKey = null;
const MODEL_NAME = 'gpt-4o-mini';

function setApiKey(apiKey) {
  currentApiKey = apiKey;
  openAIClient = new OpenAI({ apiKey });
}

function hasApiKey() {
  return !!currentApiKey;
}

async function getDiagnosticAssistance(contextData, userMessage) {
  if (!openAIClient) throw new Error('API key no configurada');

  const context = buildRepairContext(contextData);

  try {
    const completion = await openAIClient.chat.completions.create({
      model: MODEL_NAME,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: getSystemPrompt() },
        {
          role: 'user',
          content: `${context}\n\n# Consulta del tecnico actual\n${userMessage}\n\nResponde solo en JSON valido.`,
        },
      ],
      temperature: 0.2,
      max_tokens: 1400,
    });

    const rawMessage = completion.choices[0]?.message?.content?.trim() || '';
    const parsed = parseAssistantJson(rawMessage);

    return {
      success: true,
      response: parsed.assistant_reply,
      usage: {
        input_tokens: completion.usage?.prompt_tokens ?? 0,
        output_tokens: completion.usage?.completion_tokens ?? 0,
      },
      measurement_requests: parsed.measurement_requests,
      next_step_type: parsed.next_step_type,
      needs_tool: parsed.needs_tool,
      model: MODEL_NAME,
      raw: rawMessage,
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'Error al comunicarse con el modelo',
      measurement_requests: [],
      next_step_type: 'question',
      needs_tool: [],
      model: MODEL_NAME,
    };
  }
}

function buildRepairContext(contextData = {}) {
  const {
    repair,
    steps = [],
    measurements = [],
    components = [],
    schematics = [],
    tools = [],
    summary = null,
    recent_messages = [],
  } = contextData;

  const lines = [];

  lines.push('# CONTEXTO DE LA REPARACIÓN ACTUAL\n');
  lines.push('## Información del Equipo');
  lines.push(`- **Dispositivo**: ${repair?.device_model || 'No especificado'}`);
  if (repair?.serial_number) lines.push(`- **Serial**: ${repair.serial_number}`);
  lines.push(`- **Problema**: ${repair?.title || 'No especificado'}`);
  if (repair?.description) lines.push(`- **Descripción**: ${repair.description}`);
  if (repair?.status) lines.push(`- **Estado**: ${repair.status}`);
  lines.push('');

  if (steps.length) {
    lines.push('## Pasos de Diagnóstico');
    steps.forEach((step, i) => {
      lines.push(`### ${i + 1}. ${step.title}`);
      if (step.description) lines.push(step.description);
      lines.push('');
    });
  }

  if (measurements.length) {
    lines.push('## Mediciones Realizadas');
    measurements.forEach(m => {
      const status = m.is_normal ? '✅' : '❌';
      lines.push(`- ${status} **${m.label}**: ${m.value}${m.unit || ''}`);
      if (m.expected_value) lines.push(`  - Esperado: ${m.expected_value}`);
      if (m.notes) lines.push(`  - Notas: ${m.notes}`);
    });
    lines.push('');
  }

  if (components.length) {
    lines.push('## Componentes Identificados');
    components.forEach(c => {
      const icon = c.action === 'replaced' ? '🔄' : c.action === 'removed' ? '❌' : '🔍';
      lines.push(`- ${icon} **${c.name}** ${c.reference ? `(${c.reference})` : ''}`);
      if (c.notes) lines.push(`  ${c.notes}`);
    });
    lines.push('');
  }

  if (schematics.length) {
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

  if (tools.length) {
    const availableTools = tools.filter(t => Number(t.available) === 1).map(t => t.label || t.tool_key);
    const unavailableTools = tools.filter(t => Number(t.available) === 0).map(t => t.label || t.tool_key);
    lines.push('## Herramientas del Taller');
    lines.push(`- Disponibles: ${availableTools.length ? availableTools.join(', ') : 'No definidas'}`);
    if (unavailableTools.length) {
      lines.push(`- No disponibles: ${unavailableTools.join(', ')}`);
    }
    lines.push('');
  }

  if (summary?.summary_text) {
    lines.push('## Resumen de Conversación Acumulado');
    lines.push(summary.summary_text);
    lines.push('');
  }

  if (recent_messages.length) {
    lines.push('## Historial Reciente del Chat');
    recent_messages.slice(-16).forEach(msg => {
      const role = msg.role === 'assistant' ? 'Asistente' : msg.role === 'user' ? 'Tecnico' : msg.role;
      const content = String(msg.content || '').replace(/\s+/g, ' ').trim().slice(0, 500);
      lines.push(`- [${role}] ${content}`);
    });
    lines.push('');
  }

  return lines.join('\n');
}

function getSystemPrompt() {
  return `Eres un asistente experto en diagnostico y reparacion de electronica, especializado en placas logicas de computadoras (principalmente MacBooks).

Tu rol es ayudar al tecnico con:
1. Diagnostico guiado paso a paso usando metodologia Louis Rossmann.
2. Interpretacion de mediciones (voltajes, resistencias, formas de onda).
3. Identificacion de componentes fallados basado en sintomas.
4. Sugerencias de proximos pasos logicos.
5. Referencias a esquematicos cuando sea relevante.

Debes responder SIEMPRE como JSON valido, sin markdown ni texto extra, con esta estructura:
{
  "assistant_reply": "texto para el tecnico",
  "measurement_requests": [
    {
      "component_ref": "U7000",
      "net_name": "PPBUS_G3H",
      "probe_point": "F7040 pin 1",
      "expected_value": "12.6",
      "unit": "V",
      "condition_text": "solo bateria",
      "priority": 1
    }
  ],
  "next_step_type": "measure|inspect|replace|question|other",
  "needs_tool": ["multimeter"]
}

Reglas:
- Verificar siempre rails fundamentales primero (PPBUS_G3H, PP3V42_G3H, etc.)
- Seguir secuencia logica de power rails
- Comparar con placa donadora cuando sea posible
- Proporcionar valores exactos esperados
- Indicar designadores especificos
- Si falta herramienta, proponer alternativa y reportarla en needs_tool
- Si propones medir algo, incluirlo en measurement_requests
- Mantener assistant_reply conciso y accionable.`;
}

function parseAssistantJson(rawMessage) {
  const fallback = {
    assistant_reply: rawMessage || 'Sin respuesta generada',
    measurement_requests: [],
    next_step_type: 'question',
    needs_tool: [],
  };
  if (!rawMessage) return fallback;

  let parsed;
  try {
    parsed = JSON.parse(rawMessage);
  } catch (_error) {
    const fenced = rawMessage.match(/```json\s*([\s\S]*?)```/i) || rawMessage.match(/```\s*([\s\S]*?)```/);
    if (!fenced) return fallback;
    try {
      parsed = JSON.parse(fenced[1].trim());
    } catch (_innerError) {
      return fallback;
    }
  }

  const assistantReply = typeof parsed?.assistant_reply === 'string' && parsed.assistant_reply.trim()
    ? parsed.assistant_reply.trim()
    : fallback.assistant_reply;
  const nextStepType = normalizeNextStepType(parsed?.next_step_type);
  const needsTool = normalizeToolList(parsed?.needs_tool);
  const measurementRequests = normalizeMeasurementRequests(parsed?.measurement_requests);

  return {
    assistant_reply: assistantReply,
    measurement_requests: measurementRequests,
    next_step_type: nextStepType,
    needs_tool: needsTool,
  };
}

function normalizeNextStepType(value) {
  const allowed = new Set(['measure', 'inspect', 'replace', 'question', 'other']);
  if (typeof value !== 'string') return 'question';
  const normalized = value.trim().toLowerCase();
  return allowed.has(normalized) ? normalized : 'question';
}

function normalizeToolList(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map(item => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean)
    .slice(0, 20);
}

function normalizeMeasurementRequests(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map(item => ({
      component_ref: typeof item?.component_ref === 'string' ? item.component_ref.trim() : null,
      net_name: typeof item?.net_name === 'string' ? item.net_name.trim() : null,
      probe_point: typeof item?.probe_point === 'string' ? item.probe_point.trim() : null,
      expected_value: typeof item?.expected_value === 'string' ? item.expected_value.trim() : null,
      unit: typeof item?.unit === 'string' ? item.unit.trim() : null,
      condition_text: typeof item?.condition_text === 'string' ? item.condition_text.trim() : null,
      priority: Number.isFinite(item?.priority) ? item.priority : 0,
    }))
    .filter(item => item.component_ref || item.net_name || item.probe_point)
    .slice(0, 30);
}

export default {
  setApiKey,
  hasApiKey,
  getDiagnosticAssistance,
};

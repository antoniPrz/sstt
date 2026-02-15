import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Send,
  Bot,
  User,
  Loader,
  AlertCircle,
  Settings as SettingsIcon,
  History,
  FlaskConical,
  CheckCircle2,
} from 'lucide-react';
import api from '../api';

export default function AIAssistant({ repairId }) {
  const [messages, setMessages] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [taskDrafts, setTaskDrafts] = useState({});
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [hasApiKey, setHasApiKey] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const messagesEndRef = useRef(null);

  useEffect(() => {
    bootstrapAssistant();
  }, [repairId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const pendingTasks = useMemo(
    () => tasks.filter(task => task.status === 'pending'),
    [tasks]
  );

  async function bootstrapAssistant() {
    setMessages([]);
    setTasks([]);
    setTaskDrafts({});
    setHasMoreMessages(false);
    setErrorMessage('');
    await checkApiKey();
  }

  async function checkApiKey() {
    try {
      const status = await api.getAIStatus();
      setHasApiKey(status.hasApiKey);
      if (!status.hasApiKey) {
        setShowSettings(true);
        return;
      }
      setShowSettings(false);
      await Promise.all([loadHistory(), loadTasks()]);
    } catch (error) {
      setErrorMessage(error.message || 'No se pudo verificar la API key');
    }
  }

  async function handleSetApiKey() {
    if (!apiKey.trim()) return;
    try {
      await api.setAIKey(apiKey);
      setHasApiKey(true);
      setShowSettings(false);
      setApiKey('');
      await Promise.all([loadHistory(), loadTasks()]);
    } catch (error) {
      setErrorMessage(error.message || 'No se pudo guardar la API key');
    }
  }

  async function loadHistory(before) {
    if (before) setLoadingMore(true);
    else setLoadingHistory(true);

    try {
      const payload = await api.getAIMessages(repairId, { limit: 50, before });
      const normalized = (payload.items || []).map(normalizeMessage);
      setHasMoreMessages(Boolean(payload.has_more));
      if (before) {
        setMessages(prev => mergeMessages([...normalized, ...prev]));
      } else {
        setMessages(mergeMessages(normalized));
      }
    } catch (error) {
      setErrorMessage(error.message || 'No se pudo cargar historial');
    }

    if (before) setLoadingMore(false);
    else setLoadingHistory(false);
  }

  async function loadTasks() {
    setLoadingTasks(true);
    try {
      const data = await api.getMeasurementTasks(repairId, 'pending');
      setTasks(data || []);
      setTaskDrafts(prev => {
        const next = { ...prev };
        (data || []).forEach(task => {
          if (!next[task.id]) {
            next[task.id] = { measured_value: '', notes: task.notes || '' };
          }
        });
        return next;
      });
    } catch (error) {
      setErrorMessage(error.message || 'No se pudieron cargar tareas de medicion');
    }
    setLoadingTasks(false);
  }

  async function handleLoadMore() {
    if (!messages.length || loadingMore) return;
    const oldest = messages[0];
    await loadHistory(oldest.created_at);
  }

  async function handleSend() {
    if (!input.trim() || loading) return;

    const userMessage = input.trim();
    const tempId = `temp-${Date.now()}`;
    setInput('');
    setMessages(prev => [
      ...prev,
      {
        id: tempId,
        role: 'user',
        content: userMessage,
        created_at: new Date().toISOString(),
        pending: true,
      },
    ]);
    setLoading(true);
    setErrorMessage('');

    try {
      const response = await api.sendAIChat(repairId, userMessage, `client-${Date.now()}`);
      const appended = [
        normalizeMessage(response.user_message),
        normalizeMessage(response.assistant_message),
      ].filter(Boolean);
      setMessages(prev => mergeMessages([...prev.filter(msg => msg.id !== tempId), ...appended]));
      if (response.actions?.measurement_tasks_created?.length) {
        await loadTasks();
      }
    } catch (error) {
      setMessages(prev => [
        ...prev.filter(msg => msg.id !== tempId),
        {
          id: `error-${Date.now()}`,
          role: 'error',
          content: error.message || 'Error de conexion',
          created_at: new Date().toISOString(),
        },
      ]);
      setErrorMessage(error.message || 'Error de conexion');
    }

    setLoading(false);
  }

  async function submitTask(taskId) {
    const draft = taskDrafts[taskId] || {};
    if (!draft.measured_value || !String(draft.measured_value).trim()) {
      setErrorMessage('Ingresa un valor medido antes de enviar.');
      return;
    }

    try {
      const result = await api.submitMeasurementTask(taskId, {
        measured_value: draft.measured_value,
        notes: draft.notes || null,
      });
      setErrorMessage('');
      await loadTasks();

      // If backend triggered an auto AI response, add it to messages
      if (result.ai_response) {
        const aiResp = result.ai_response;
        const newMessages = [
          normalizeMessage(aiResp.user_message),
          normalizeMessage(aiResp.assistant_message),
        ].filter(Boolean);
        setMessages(prev => mergeMessages([...prev, ...newMessages]));

        // Load new tasks if the AI created more
        if (aiResp.actions?.measurement_tasks_created?.length) {
          await loadTasks();
        }
      }
    } catch (error) {
      setErrorMessage(error.message || 'No se pudo enviar la medicion');
    }
  }

  async function markTaskSkipped(taskId) {
    try {
      await api.updateMeasurementTask(taskId, { status: 'skipped' });
      await loadTasks();
    } catch (error) {
      setErrorMessage(error.message || 'No se pudo marcar la tarea');
    }
  }

  function updateTaskDraft(taskId, changes) {
    setTaskDrafts(prev => ({
      ...prev,
      [taskId]: {
        ...(prev[taskId] || { measured_value: '', notes: '' }),
        ...changes,
      },
    }));
  }

  function scrollToBottom() {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }

  if (showSettings) {
    return (
      <div className="ai-settings">
        <div className="ai-settings-content">
          <SettingsIcon size={48} className="ai-settings-icon" />
          <h3>Configurar Asistente de IA</h3>
          <p>Ingresa tu API Key de OpenAI para usar el asistente de diagnóstico.</p>
          <input
            type="password"
            placeholder="sk-..."
            value={apiKey}
            onChange={e => setApiKey(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSetApiKey()}
            autoFocus
          />
          <button className="btn btn-primary" onClick={handleSetApiKey}>
            Guardar API Key
          </button>
          <p className="ai-settings-help">
            <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener">
              Obtén tu API key aquí →
            </a>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="ai-assistant">
      <div className="ai-header">
        <Bot size={20} />
        <span>Asistente de Diagnóstico</span>
        <span className="ai-header-meta">
          <History size={14} /> {messages.length} mensajes
        </span>
        <button
          className="btn-icon"
          onClick={() => setShowSettings(true)}
          title="Configurar API Key"
        >
          <SettingsIcon size={16} />
        </button>
      </div>

      <div className="ai-messages">
        {hasMoreMessages && (
          <button className="ai-load-more" onClick={handleLoadMore} disabled={loadingMore}>
            {loadingMore ? 'Cargando...' : 'Cargar mensajes anteriores'}
          </button>
        )}

        {loadingHistory && (
          <div className="ai-message ai-message-assistant">
            <div className="ai-message-avatar"><Loader size={16} className="spin" /></div>
            <div className="ai-message-content">Cargando historial...</div>
          </div>
        )}

        {messages.length === 0 && (
          <div className="ai-welcome">
            <Bot size={48} />
            <h4>Asistente de Diagnóstico Listo</h4>
            <p>Pregúntame sobre el diagnóstico de esta reparación. Tengo acceso a todos los pasos, mediciones y componentes registrados.</p>
            <div className="ai-suggestions">
              <button onClick={() => setInput('¿Qué debo verificar primero?')}>
                ¿Qué debo verificar primero?
              </button>
              <button onClick={() => setInput('¿Qué componente puede estar fallando?')}>
                ¿Qué componente puede estar fallando?
              </button>
              <button onClick={() => setInput('¿Cuál es el siguiente paso lógico?')}>
                ¿Cuál es el siguiente paso lógico?
              </button>
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={msg.id || i} className={`ai-message ai-message-${msg.role}`}>
            <div className="ai-message-avatar">
              {msg.role === 'user' ? <User size={16} /> :
                msg.role === 'error' ? <AlertCircle size={16} /> :
                  <Bot size={16} />}
            </div>
            <div className="ai-message-content">
              {msg.content}
              <div className="ai-message-meta">
                {formatTimestamp(msg.created_at)}
                {msg.pending ? ' · enviando...' : ''}
              </div>
              {msg.usage?.input_tokens !== undefined && (
                <div className="ai-usage">
                  {msg.usage.input_tokens}↑ {msg.usage.output_tokens}↓ tokens
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="ai-message ai-message-assistant">
            <div className="ai-message-avatar">
              <Loader size={16} className="spin" />
            </div>
            <div className="ai-message-content">Analizando...</div>
          </div>
        )}

        {pendingTasks.length > 0 && (
          <div className="ai-task-panel">
            <div className="ai-task-title">
              <FlaskConical size={16} />
              <span>Mediciones pendientes ({pendingTasks.length})</span>
            </div>
            {pendingTasks.map(task => (
              <div key={task.id} className="ai-task-card">
                <div className="ai-task-head">
                  <strong>{task.component_ref || task.net_name || 'Medicion'}</strong>
                  {task.net_name && <span className="ai-task-net">{task.net_name}</span>}
                </div>
                <p className="ai-task-hint">
                  {task.probe_point || 'Sin punto especificado'}
                  {task.expected_value ? ` | Esperado: ${task.expected_value}${task.unit || ''}` : ''}
                </p>
                {task.condition_text && <p className="ai-task-hint">Condicion: {task.condition_text}</p>}
                <div className="ai-task-form">
                  <input
                    type="text"
                    placeholder={`Valor medido${task.unit ? ` (${task.unit})` : ''}`}
                    value={taskDrafts[task.id]?.measured_value || ''}
                    onChange={e => updateTaskDraft(task.id, { measured_value: e.target.value })}
                  />
                  <input
                    type="text"
                    placeholder="Notas (opcional)"
                    value={taskDrafts[task.id]?.notes || ''}
                    onChange={e => updateTaskDraft(task.id, { notes: e.target.value })}
                  />
                  <div className="ai-task-actions">
                    <button className="btn btn-success" onClick={() => submitTask(task.id)}>
                      <CheckCircle2 size={14} /> Enviar
                    </button>
                    <button className="btn btn-ghost" onClick={() => markTaskSkipped(task.id)}>
                      Omitir
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {errorMessage && <div className="ai-error-banner">{errorMessage}</div>}

      <div className="ai-input-container">
        <input
          type="text"
          placeholder="Pregunta sobre el diagnóstico..."
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSend()}
          disabled={loading}
        />
        <button
          className="btn btn-primary"
          onClick={handleSend}
          disabled={loading || !input.trim() || !hasApiKey || loadingTasks}
        >
          <Send size={18} />
        </button>
      </div>
    </div>
  );
}

function normalizeMessage(message) {
  if (!message) return null;
  const usage = message.usage || (
    message.usage_input_tokens !== undefined || message.usage_output_tokens !== undefined
      ? {
        input_tokens: message.usage_input_tokens ?? 0,
        output_tokens: message.usage_output_tokens ?? 0,
      }
      : null
  );

  return {
    id: message.id,
    role: message.role,
    content: message.content,
    created_at: message.created_at,
    usage,
    meta: message.meta || null,
  };
}

function mergeMessages(messages) {
  const seen = new Set();
  return messages.filter(msg => {
    if (!msg?.id) return false;
    if (seen.has(msg.id)) return false;
    seen.add(msg.id);
    return true;
  });
}

function formatTimestamp(value) {
  if (!value) return '';
  const date = new Date(value.includes('T') ? value : `${value}Z`);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('es', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
}

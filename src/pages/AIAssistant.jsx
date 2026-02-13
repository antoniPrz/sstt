import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Loader, AlertCircle, Settings as SettingsIcon } from 'lucide-react';
import api from '../api';

export default function AIAssistant({ repairId }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const messagesEndRef = useRef(null);

  useEffect(() => {
    checkApiKey();
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  async function checkApiKey() {
    const status = await api.getAIStatus();
    setHasApiKey(status.hasApiKey);
    if (!status.hasApiKey) {
      setShowSettings(true);
    }
  }

  async function handleSetApiKey() {
    if (!apiKey.trim()) return;
    await api.setAIKey(apiKey);
    setHasApiKey(true);
    setShowSettings(false);
    setApiKey('');
  }

  async function handleSend() {
    if (!input.trim() || loading) return;

    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setLoading(true);

    try {
      const response = await api.askAI(repairId, userMessage);
      
      if (response.success) {
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: response.response,
          usage: response.usage
        }]);
      } else {
        setMessages(prev => [...prev, {
          role: 'error',
          content: response.error || 'Error al comunicarse con la IA'
        }]);
      }
    } catch (error) {
      setMessages(prev => [...prev, {
        role: 'error',
        content: 'Error de conexión'
      }]);
    }

    setLoading(false);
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
        <button 
          className="btn-icon" 
          onClick={() => setShowSettings(true)}
          title="Configurar API Key"
        >
          <SettingsIcon size={16} />
        </button>
      </div>

      <div className="ai-messages">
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
          <div key={i} className={`ai-message ai-message-${msg.role}`}>
            <div className="ai-message-avatar">
              {msg.role === 'user' ? <User size={16} /> : 
               msg.role === 'error' ? <AlertCircle size={16} /> : 
               <Bot size={16} />}
            </div>
            <div className="ai-message-content">
              {msg.content}
              {msg.usage && (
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

        <div ref={messagesEndRef} />
      </div>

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
          disabled={loading || !input.trim()}
        >
          <Send size={18} />
        </button>
      </div>
    </div>
  );
}

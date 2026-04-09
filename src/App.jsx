import React, { useState, useRef, useEffect } from 'react';
import { 
  Send, 
  Mic, 
  Square, 
  Trash2, 
  Printer, 
  User, 
  Bot, 
  Loader2,
  Paperclip,
  FileText,
  X,
  AlertTriangle
} from 'lucide-react';

// URL del Webhook de n8n
const WEBHOOK_URL = 'https://juanmorsu.app.n8n.cloud/webhook-test/reparatech-webhook';

const WELCOME_MESSAGE = { 
  id: '1', 
  type: 'bot', 
  text: '¡Hola! Bienvenido al soporte avanzado de ReparaTech. Puedo ayudarte analizando tus mensajes, audios o documentos (PDF/Word) sobre tus impresoras. ¿Qué sucede?', 
  timestamp: new Date() 
};

const App = () => {
  const [messages, setMessages] = useState([WELCOME_MESSAGE]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadProgress, setUploadProgress] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  
  const messagesEndRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const fileInputRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const addMessage = (text, type, fileInfo = null) => {
    const newMessage = {
      id: Date.now().toString(),
      type,
      text,
      fileInfo,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, newMessage]);
  };

  const handleSendMessage = async (e) => {
    if (e) e.preventDefault();
    if (!inputText.trim() && !selectedFile) return;

    const messageText = inputText;
    const fileToSend = selectedFile;
    
    setInputText('');
    setSelectedFile(null);
    setIsTyping(true);

    if (fileToSend) {
      addMessage(messageText || `Archivo adjunto: ${fileToSend.name}`, 'user', { name: fileToSend.name, type: fileToSend.type });
    } else {
      addMessage(messageText, 'user');
    }

    try {
      setUploadProgress(fileToSend ? 'Subiendo archivo...' : 'Consultando IA...');
      
      let response;

      if (fileToSend) {
        // Detectar si es docx para cambiar el tipo dinámicamente
        const isDocx = fileToSend.name.toLowerCase().endsWith('.docx');
        const tipoArchivo = isDocx ? 'docx' : 'documento';

        const formData = new FormData();
        formData.append('data', fileToSend); 
        formData.append('tipo', tipoArchivo);
        formData.append('mensaje', messageText || `Archivo: ${fileToSend.name}`);
        formData.append('nombreArchivo', fileToSend.name);

        response = await fetch(WEBHOOK_URL, {
          method: 'POST',
          body: formData
        });
      } else {
        response = await fetch(WEBHOOK_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            tipo: "texto",
            mensaje: messageText
          })
        });
      }

      if (!response.ok) throw new Error('Error en el servidor');
      
      const data = await response.json();
      const botResponse = data.output || data.text || data.mensaje || data.message || "He procesado tu solicitud correctamente.";
      addMessage(botResponse, 'bot');
    } catch (error) {
      addMessage('Error de conexión. Revisa que el webhook de n8n esté activo.', 'bot');
    } finally {
      setIsTyping(false);
      setUploadProgress('');
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      audioChunksRef.current = [];
      
      mediaRecorderRef.current.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      mediaRecorderRef.current.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        sendAudio(audioBlob);
        stream.getTracks().forEach(t => t.stop());
        setIsRecording(false);
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);
    } catch (err) {
      addMessage('Error al acceder al micrófono.', 'bot');
      setIsRecording(false);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const sendAudio = async (blob) => {
    setIsTyping(true);
    setUploadProgress('Procesando audio...');
    addMessage('🎤 Mensaje de voz enviado', 'user');

    const formData = new FormData();
    formData.append('data', blob, 'voce.webm');
    formData.append('tipo', 'audio');
    formData.append('mensaje', 'Mensaje de voz');

    try {
      const response = await fetch(WEBHOOK_URL, { method: 'POST', body: formData });
      const data = await response.json();
      const botResponse = data.output || data.text || data.mensaje || data.message || "Audio procesado.";
      addMessage(botResponse, 'bot');
    } catch (error) {
      addMessage('Error al procesar el audio.', 'bot');
    } finally {
      setIsTyping(false);
      setUploadProgress('');
    }
  };

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
      e.target.value = '';
    }
  };

  const confirmClearChat = () => {
    setMessages([{ ...WELCOME_MESSAGE, timestamp: new Date() }]);
    setShowDeleteConfirm(false);
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="flex flex-col h-screen bg-slate-50 font-sans text-slate-900 overflow-hidden">
      {/* Modal de Confirmación de Borrado */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 text-amber-600 mb-4">
              <AlertTriangle size={24} />
              <h3 className="font-bold text-lg text-slate-900">¿Borrar conversación?</h3>
            </div>
            <p className="text-slate-600 text-sm mb-6">
              Esta acción eliminará todo el historial de mensajes actual.
            </p>
            <div className="flex gap-3">
              <button 
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 py-2.5 rounded-xl font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
              >
                Cancelar
              </button>
              <button 
                onClick={confirmClearChat}
                className="flex-1 py-2.5 rounded-xl font-semibold bg-red-600 text-white hover:bg-red-700 transition-colors"
              >
                Sí, borrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="bg-white border-b px-6 py-4 flex justify-between items-center shadow-sm z-10 shrink-0">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-600 p-2 rounded-xl">
            <Printer className="text-white w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-lg leading-none">ReparaTech <span className="text-indigo-600">Pro</span></h1>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest mt-1 font-semibold">Sistema RAG Automatizado</p>
          </div>
        </div>
        <button 
          onClick={() => setShowDeleteConfirm(true)} 
          className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
          title="Borrar historial"
        >
          <Trash2 size={20} />
        </button>
      </header>

      {/* Chat Area */}
      <main className="flex-1 overflow-y-auto p-4 space-y-6 scrollbar-thin scrollbar-thumb-slate-200">
        <div className="max-w-3xl mx-auto">
          {messages.map((msg) => (
            <div key={msg.id} className={`flex mb-6 animate-in fade-in slide-in-from-bottom-2 duration-300 ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`flex gap-3 max-w-[85%] ${msg.type === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                  msg.type === 'user' ? 'bg-indigo-600 text-white' : 'bg-white border text-slate-600 shadow-sm'
                }`}>
                  {msg.type === 'user' ? <User size={16} /> : <Bot size={16} />}
                </div>
                <div className={`px-4 py-3 rounded-2xl ${
                  msg.type === 'user' 
                    ? 'bg-indigo-600 text-white rounded-tr-none' 
                    : 'bg-white border border-slate-200 text-slate-800 rounded-tl-none shadow-sm'
                }`}>
                  {msg.fileInfo && (
                    <div className={`flex items-center gap-2 mb-2 p-2 rounded-lg text-xs ${msg.type === 'user' ? 'bg-indigo-700' : 'bg-slate-100'}`}>
                      <FileText size={14} />
                      <span className="truncate max-w-[150px] font-medium">{msg.fileInfo.name}</span>
                    </div>
                  )}
                  <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                  <span className="text-[9px] mt-2 block opacity-50 tracking-wide font-medium">
                    {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>
            </div>
          ))}
          {isTyping && (
            <div className="flex gap-3 items-center opacity-70 animate-in fade-in">
              <div className="w-8 h-8 rounded-full bg-white border flex items-center justify-center"><Bot size={16} /></div>
              <div className="bg-white border p-3 rounded-2xl rounded-tl-none flex items-center gap-3">
                <span className="text-xs text-slate-500 font-medium">{uploadProgress || 'Consultando base de datos...'}</span>
                <div className="flex gap-1">
                  <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-bounce"></div>
                  <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-bounce [animation-delay:0.2s]"></div>
                  <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-bounce [animation-delay:0.4s]"></div>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </main>

      {/* Input Area */}
      <footer className="bg-white border-t p-4 pb-6 shrink-0">
        <div className="max-w-3xl mx-auto">
          {selectedFile && (
            <div className="flex items-center justify-between bg-indigo-50 border border-indigo-100 p-2 rounded-t-xl mb-[-1px] mx-2 animate-in slide-in-from-bottom-2">
              <div className="flex items-center gap-2 text-indigo-700 text-xs font-semibold">
                <FileText size={16} />
                <span>{selectedFile.name}</span>
              </div>
              <button onClick={() => setSelectedFile(null)} className="p-1 hover:bg-indigo-200 rounded-full text-indigo-400 transition-colors"><X size={14} /></button>
            </div>
          )}

          <div className="relative">
            {isRecording && (
              <div className="absolute inset-0 bg-white z-20 flex items-center justify-between px-4 border border-red-100 rounded-2xl shadow-inner">
                <div className="flex items-center gap-3 text-red-600">
                  <span className="relative flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-red-600"></span>
                  </span>
                  <span className="text-sm font-bold tracking-tight">ESCUCHANDO...</span>
                </div>
                <button 
                  type="button"
                  onClick={stopRecording} 
                  className="bg-red-600 text-white p-2 rounded-full hover:bg-red-700 shadow-lg active:scale-90 transition-all"
                >
                  <Square size={18} fill="currentColor" />
                </button>
              </div>
            )}

            <form onSubmit={handleSendMessage} className="flex items-center gap-2 bg-slate-100 p-2 rounded-2xl border border-slate-200 focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500 focus-within:bg-white transition-all">
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileSelect} 
                className="hidden" 
                accept=".pdf,.doc,.docx,.txt"
              />
              <button 
                type="button" 
                onClick={() => fileInputRef.current.click()}
                className={`p-2 rounded-xl transition-all ${selectedFile ? 'text-indigo-600 bg-indigo-50' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-200'}`}
                title="Adjuntar archivo"
              >
                <Paperclip size={20} />
              </button>
              
              <button 
                type="button" 
                onClick={startRecording}
                className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                title="Grabar audio"
              >
                <Mic size={20} />
              </button>

              <input 
                type="text" 
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Describe el problema..."
                className="flex-1 bg-transparent border-none focus:ring-0 text-sm py-2 px-1 placeholder:text-slate-400 text-slate-900"
                disabled={isTyping}
              />

              <button 
                type="submit" 
                disabled={(!inputText.trim() && !selectedFile) || isTyping}
                className={`p-2.5 rounded-xl transition-all ${
                  (!inputText.trim() && !selectedFile) || isTyping 
                  ? 'bg-slate-200 text-slate-400 cursor-not-allowed' 
                  : 'bg-indigo-600 text-white shadow-md hover:bg-indigo-700 active:scale-95'
                }`}
              >
                {isTyping ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
              </button>
            </form>
          </div>
          <p className="text-[10px] text-center text-slate-400 mt-3 font-medium uppercase tracking-widest">
            Soporte Multicanal: Texto • Audio • Documentos
          </p>
        </div>
      </footer>
    </div>
  );
};

export default App;
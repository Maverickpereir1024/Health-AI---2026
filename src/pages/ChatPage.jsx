

import React, { useState, useRef, useEffect } from 'react';
import { Send, User, ArrowLeft, Loader2, Trash2, Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import { getSmartResponse } from '../services/ai'; 
import { auth, db } from '../config/firebase';
import { 
  doc, 
  collection, 
  addDoc, 
  query, 
  orderBy, 
  onSnapshot, 
  serverTimestamp,
  deleteDoc,
  getDocs
} from 'firebase/firestore';

/** Renderiza enlaces, negritas, cursivas y código en línea a partir de Markdown básico. */
const renderInlineMarkdown = (text, isUser = false, onOpenMap = null) => {
  const tokenRegex = /(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      const linkClass = `underline font-semibold transition-colors ${
        isUser
          ? 'text-white hover:text-indigo-100'
          : 'text-indigo-600 hover:text-indigo-800'
      }`;

      if (href === '#map' && onOpenMap) {
        return (
          <button
            key={idx}
            type="button"
            onClick={onOpenMap}
            className={`${linkClass} text-left inline`}
          >
            {label}
          </button>
        );
      }

      const isSafeHref = href.startsWith('/') || /^https?:\/\//i.test(href);
      if (isSafeHref) {
        return (
          <a
            key={idx}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={linkClass}
          >
            {label}
          </a>
        );
      }
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={idx} className="px-1.5 py-0.5 bg-black/5 rounded text-[0.9em] font-mono">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
};

/** Formatea párrafos, listas y encabezados Markdown en los mensajes del chat. */
const FormattedMessage = ({ text, isUser = false, onOpenMap = null }) => {
  if (!text) return null;

  const lines = text.split(/\r?\n/);
  const blocks = [];
  let currentList = null;

  const flushList = () => {
    if (currentList) {
      blocks.push(currentList);
      currentList = null;
    }
  };

  lines.forEach((rawLine) => {
    const line = rawLine.trim();

    if (!line) {
      flushList();
      return;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.+)/);
    if (bulletMatch) {
      if (currentList?.type !== 'ul') {
        flushList();
        currentList = { type: 'ul', items: [] };
      }
      currentList.items.push(bulletMatch[1]);
      return;
    }

    const orderedMatch = line.match(/^\d+[.)]\s+(.+)/);
    if (orderedMatch) {
      if (currentList?.type !== 'ol') {
        flushList();
        currentList = { type: 'ol', items: [] };
      }
      currentList.items.push(orderedMatch[1]);
      return;
    }

    flushList();

    const headingMatch = line.match(/^(#{1,3})\s+(.+)/);
    if (headingMatch) {
      blocks.push({ type: 'heading', level: headingMatch[1].length, text: headingMatch[2] });
      return;
    }

    blocks.push({ type: 'p', text: line });
  });

  flushList();

  return (
    <div className="space-y-2.5 text-justify">
      {blocks.map((block, index) => {
        if (block.type === 'ul') {
          return (
            <ul key={index} className="list-disc pl-5 space-y-1.5">
              {block.items.map((item, idx) => (
                <li key={idx}>{renderInlineMarkdown(item, isUser, onOpenMap)}</li>
              ))}
            </ul>
          );
        }

        if (block.type === 'ol') {
          return (
            <ol key={index} className="list-decimal pl-5 space-y-1.5">
              {block.items.map((item, idx) => (
                <li key={idx}>{renderInlineMarkdown(item, isUser, onOpenMap)}</li>
              ))}
            </ol>
          );
        }

        if (block.type === 'heading') {
          const sizeClass = block.level === 1 ? 'text-base md:text-lg' : 'text-sm md:text-base';
          return (
            <h4 key={index} className={`font-bold pt-1 text-left ${sizeClass}`}>
              {renderInlineMarkdown(block.text, isUser, onOpenMap)}
            </h4>
          );
        }

        return <p key={index}>{renderInlineMarkdown(block.text, isUser, onOpenMap)}</p>;
      })}
    </div>
  );
};

const ChatPage = ({ onBack, userPhoto = '', onOpenMap, language = 'es' }) => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [userBio, setUserBio] = useState('');
  const [syncedPhoto, setSyncedPhoto] = useState(userPhoto);
  
  // Estados para Voz
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const recognitionRef = useRef(null);
  const shouldListenRef = useRef(false);
  const baseInputRef = useRef('');
  const latestInputRef = useRef('');
  const inputRef = useRef(null);
  const synthRef = useRef(window.speechSynthesis);

  const messagesEndRef = useRef(null);
  const user = auth.currentUser;

  useEffect(() => {
    latestInputRef.current = input;
  }, [input]);

  // 1. Configurar Reconocimiento de Voz (Al cargar)
  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.lang = 'es-ES';
        recognition.interimResults = true;

        recognition.onresult = (event) => {
            if (!shouldListenRef.current) return;
            let sessionTranscript = '';
            for (let i = 0; i < event.results.length; i++) {
              sessionTranscript += event.results[i][0].transcript;
            }
            const cleanSession = sessionTranscript.trim();
            const prefix = baseInputRef.current;
            const combined = prefix ? `${prefix} ${cleanSession}`.trim() : cleanSession;
            setInput(combined);
        };

        recognition.onerror = (event) => {
            console.error("Error de voz:", event.error);
            if (event.error === 'no-speech') {
              return;
            }
            shouldListenRef.current = false;
            setIsListening(false);

            if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
              setVoiceError('Permiso de micrófono denegado. Actívalo en el navegador.');
            } else if (event.error === 'audio-capture') {
              setVoiceError('No se encontró ningún micrófono conectado.');
            } else if (event.error === 'network') {
              setVoiceError('El navegador bloqueó el servicio de voz (ej. Brave) o no hay conexión. Prueba en Chrome o Edge.');
            } else if (event.error !== 'aborted') {
              setVoiceError(`Error de micrófono: ${event.error}`);
            }
        };

        recognition.onend = () => {
            if (shouldListenRef.current) {
              baseInputRef.current = latestInputRef.current.trim();
              try {
                recognition.start();
              } catch {
                shouldListenRef.current = false;
                setIsListening(false);
              }
            } else {
              setIsListening(false);
            }
        };

        recognitionRef.current = recognition;
    }

    return () => {
      shouldListenRef.current = false;
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignorar si ya estaba detenido
      }
    };
  }, []);

  // 2. Cargar Bio y Foto de Perfil en tiempo real
  useEffect(() => {
    if (!user) return;
    const docRef = doc(db, 'users', user.uid);
    const unsubscribe = onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setUserBio(data.bio || '');
          setSyncedPhoto(data.photo_url || '');
        }
      },
      (error) => console.error("Error perfil chat:", error)
    );
    return () => unsubscribe();
  }, [user]);

  const effectivePhoto = syncedPhoto || userPhoto;

  // 3. Historial de Chat
  useEffect(() => {
    if (!user) return;
    const chatRef = collection(db, 'users', user.uid, 'chat_history');
    const q = query(chatRef, orderBy('createdAt', 'asc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      if (snapshot.empty) {
        addDoc(chatRef, {
          text: 'Hola, soy Health-AI. Estoy aquí para escucharte. ¿Cómo te sientes hoy?',
          role: 'bot',
          createdAt: serverTimestamp()
        });
      } else {
        const history = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setMessages(history);
      }
    });
    return () => unsubscribe();
  }, [user]);

  // Scroll automático
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // --- FUNCIONES DE VOZ ---
  
  const toggleListening = () => {
    if (!recognitionRef.current) {
      alert("Tu navegador no soporta dictado por voz.");
      return;
    }

    if (isListening) {
        shouldListenRef.current = false;
        recognitionRef.current.stop();
        setIsListening(false);
    } else {
        setVoiceError('');
        baseInputRef.current = input.trim();
        shouldListenRef.current = true;
        try {
          recognitionRef.current.start();
          setIsListening(true);
          inputRef.current?.focus();
        } catch (err) {
          console.error("Error iniciando micrófono:", err);
          shouldListenRef.current = false;
          setIsListening(false);
        }
    }
  };

  const speakText = (text) => {
    if (synthRef.current.speaking) {
        synthRef.current.cancel();
        setIsSpeaking(false);
        return;
    }
    
    const cleanText = text
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/\*\*/g, '')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/^\s*[-*#]+\s+/gm, '');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'es-ES';
    utterance.rate = 1; // Velocidad normal
    utterance.onend = () => setIsSpeaking(false);
    
    setIsSpeaking(true);
    synthRef.current.speak(utterance);
  };

  // --- ENVIAR MENSAJE ---
  const handleSend = async (e, textOverride = null) => {
    if (e) e.preventDefault();
    const textToSend = textOverride || input;
    if (!textToSend.trim()) return;

    if (shouldListenRef.current) {
      shouldListenRef.current = false;
      try {
        recognitionRef.current?.abort();
      } catch {
        recognitionRef.current?.stop();
      }
      setIsListening(false);
    }

    baseInputRef.current = '';
    latestInputRef.current = '';
    setInput('');
    setLoading(true);

    try {
      await addDoc(collection(db, 'users', user.uid, 'chat_history'), {
        text: textToSend,
        role: 'user',
        createdAt: serverTimestamp()
      });

      const botResponseText = await getSmartResponse(textToSend, userBio, user?.uid, language);

      await addDoc(collection(db, 'users', user.uid, 'chat_history'), {
        text: botResponseText,
        role: 'bot',
        createdAt: serverTimestamp()
      });

      // Leemos la respuesta automáticamente si el usuario usó voz recientemente (opcional)
      // O simplemente dejamos que el usuario pulse el botón de hablar.

    } catch (error) {
      console.error("Error en chat:", error);
    } finally {
      setLoading(false);
    }
  };

  const clearHistory = async () => {
    if (window.confirm("¿Borrar conversación?")) {
      const chatRef = collection(db, 'users', user.uid, 'chat_history');
      const snapshot = await getDocs(chatRef);
      snapshot.forEach(doc => deleteDoc(doc.ref));
    }
  };

  return (
    <div className="fixed inset-0 flex flex-col bg-[#F8FAFC] overflow-hidden">
      
      {/* HEADER */}
      <div className="bg-white px-4 py-3 border-b border-gray-200 flex items-center justify-between shadow-sm z-20 shrink-0">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-600">
            <ArrowLeft size={24} />
          </button>
          <div className="w-10 h-10 bg-white rounded-full shadow-md border border-indigo-100 overflow-hidden flex items-center justify-center shrink-0">
            <img src="/IMG/isotipo.jpeg" alt="Health-AI" className="w-full h-full object-cover scale-150" />
          </div>
          <div>
            <h1 className="font-bold text-gray-800 leading-tight">Health-AI</h1>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
              <span className="text-xs text-gray-500 font-medium">Voz Activa</span>
            </div>
          </div>
        </div>
        
        <button onClick={clearHistory} className="p-2 text-gray-400 hover:text-red-500 transition-colors">
          <Trash2 size={20} />
        </button>
      </div>

      {/* MENSAJES */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-6 bg-[#F8FAFC]">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex items-end gap-2 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 shadow-sm border overflow-hidden ${
              msg.role === 'user'
                ? 'border-white bg-indigo-100 text-indigo-600'
                : 'border-gray-200 bg-white'
            }`}>
              {msg.role === 'user' ? (
                effectivePhoto ? (
                  <img src={effectivePhoto} alt="Usuario" className="w-full h-full object-cover" />
                ) : (
                  <User size={16} />
                )
              ) : (
                <img src="/IMG/isotipo.jpeg" alt="Health-AI" className="w-full h-full object-cover scale-150" />
              )}
            </div>

            <div className={`max-w-[85%] md:max-w-[70%] p-4 rounded-2xl text-sm md:text-base leading-relaxed shadow-sm relative group ${
              msg.role === 'user' 
                ? 'bg-indigo-600 text-white rounded-br-none' 
                : 'bg-white text-gray-800 border border-gray-100 rounded-bl-none'
            }`}>
              <FormattedMessage text={msg.text} isUser={msg.role === 'user'} onOpenMap={onOpenMap} />

              {/* Botón para leer en voz alta (solo mensajes del bot) */}
              {msg.role === 'bot' && (
                  <button 
                    onClick={() => speakText(msg.text)}
                    className="absolute -right-8 top-2 p-1 text-gray-400 hover:text-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Leer en voz alta"
                  >
                    {isSpeaking ? <VolumeX size={16} /> : <Volume2 size={16} />}
                  </button>
              )}
            </div>
          </div>
        ))}
        
        {loading && (
          <div className="flex items-end gap-2 animate-fade-in">
             <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center border border-gray-200 shadow-sm overflow-hidden shrink-0">
                <img src="/IMG/isotipo.jpeg" alt="Health-AI" className="w-full h-full object-cover scale-150" />
             </div>
             <div className="bg-white border border-gray-100 p-4 rounded-2xl rounded-bl-none shadow-sm flex gap-1 items-center">
               <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></span>
               <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-100"></span>
               <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-200"></span>
             </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* INPUT + MICRÓFONO */}
      <div className="p-4 bg-white border-t border-gray-200 shrink-0">
        {voiceError && (
          <div className="max-w-4xl mx-auto mb-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center justify-between">
            <span>{voiceError}</span>
            <button
              type="button"
              onClick={() => setVoiceError('')}
              className="ml-2 font-bold text-amber-700 hover:text-amber-900"
            >
              ✕
            </button>
          </div>
        )}
        <div className="max-w-4xl mx-auto relative flex items-center gap-2">
          
          {/* Botón de Micrófono */}
          <button
            type="button"
            onClick={toggleListening}
            className={`p-3 rounded-full transition-all shadow-sm ${
                isListening 
                ? 'bg-red-500 text-white animate-pulse ring-4 ring-red-200' 
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
            title={isListening ? "Toca para detener el micrófono" : "Toca para hablar"}
          >
            {isListening ? <MicOff size={20} /> : <Mic size={20} />}
          </button>

          <form onSubmit={handleSend} className="flex-1 flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              className="w-full pl-5 pr-14 py-4 bg-gray-50 border border-gray-200 rounded-full focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all outline-none shadow-inner text-gray-700 placeholder-gray-400"
              placeholder={isListening ? "Escuchando..." : "Escribe o habla..."}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
            />
            <button 
              type="submit"
              disabled={loading || !input.trim()}
              className="absolute right-2 p-2.5 bg-indigo-600 text-white rounded-full hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg transform active:scale-95"
            >
              <span key={loading ? 'sending' : 'ready'} className="inline-flex items-center">
                {loading ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ChatPage;
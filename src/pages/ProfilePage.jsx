import React, { useState, useEffect } from 'react';
import { 
  LogOut, MessageCircle, ClipboardList, 
  BarChart2, Sparkles, Info, Wind, Phone,
  HeartHandshake, Plus, Trash2, X, Check, ShieldCheck
} from 'lucide-react';
import { auth, db } from '../config/firebase';
import { doc, getDoc, setDoc, serverTimestamp, collection, query, orderBy, getDocs } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { AreaChart, Area, ResponsiveContainer } from 'recharts';
import CrisisModal from '../components/CrisisModal'; // Importar Modal
import { formatFullName } from '../utils/formatName';

const STABILIZER_SUGGESTIONS = [
  'Tomar un vaso de agua fría',
  'Respiración profunda 4-7-8',
  'Escuchar mi playlist tranquila',
  'Salir a tomar aire fresco',
];

const EMPTY_CONTACT = { name: '', relation: '', phone: '' };

const ProfilePage = ({ onNavigate, language = 'es', userName = '' }) => {
  const isEn = language === 'en';
  const [fullName, setFullName] = useState(() =>
    formatFullName(userName || auth.currentUser?.displayName || '')
  );
  const [lastScore, setLastScore] = useState(null);
  const [miniChartData, setMiniChartData] = useState([]);
  const [showCrisisModal, setShowCrisisModal] = useState(false); // Estado para el modal SOS

  // Estado de Red de Apoyo personalizable
  const [supportNetwork, setSupportNetwork] = useState({
    contacts: [],
    stabilizers: [],
  });
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [draftContacts, setDraftContacts] = useState([{ ...EMPTY_CONTACT }]);
  const [draftStabilizers, setDraftStabilizers] = useState([]);
  const [newStabilizer, setNewStabilizer] = useState('');
  const [savingSupport, setSavingSupport] = useState(false);
  const [supportFeedback, setSupportFeedback] = useState('');

  useEffect(() => {
    if (userName) {
      setFullName(formatFullName(userName));
    }
  }, [userName]);

  useEffect(() => {
    const fetchData = async () => {
      if (!auth.currentUser) return;
      const uid = auth.currentUser.uid;

      const docRef = doc(db, 'users', uid);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const data = docSnap.data();
        setFullName(formatFullName(data.full_name || auth.currentUser.displayName || ''));
        if (data.support_network) {
          setSupportNetwork({
            contacts: Array.isArray(data.support_network.contacts)
              ? data.support_network.contacts.slice(0, 2)
              : [],
            stabilizers: Array.isArray(data.support_network.stabilizers)
              ? data.support_network.stabilizers
              : [],
          });
        }
      } else {
        const newProfile = {
          full_name: auth.currentUser.displayName || 'Usuario',
          email: auth.currentUser.email,
          bio: '',
          created_at: serverTimestamp(),
          role: 'user'
        };
        await setDoc(docRef, newProfile);
        setFullName(newProfile.full_name);
      }

      const assessmentsRef = collection(db, 'users', uid, 'assessments');
      const q = query(assessmentsRef, orderBy('createdAt', 'asc'));
      const querySnapshot = await getDocs(q);
      
      const docs = querySnapshot.docs.map(d => d.data());
      if (docs.length > 0) {
        setLastScore(docs[docs.length - 1]);
        setMiniChartData(docs.slice(-5).map(d => ({ score: d.score || d.totalScore })));
      }
    };

    fetchData();
  }, []);

  const openSupportConfig = () => {
    setDraftContacts(
      supportNetwork.contacts.length > 0
        ? supportNetwork.contacts.map((c) => ({ ...c }))
        : [{ ...EMPTY_CONTACT }]
    );
    setDraftStabilizers([...supportNetwork.stabilizers]);
    setNewStabilizer('');
    setSupportFeedback('');
    setShowSupportModal(true);
  };

  const handleContactChange = (index, field, value) => {
    setDraftContacts((prev) =>
      prev.map((contact, idx) =>
        idx === index ? { ...contact, [field]: value } : contact
      )
    );
  };

  const handleAddContactSlot = () => {
    if (draftContacts.length >= 2) return;
    setDraftContacts((prev) => [...prev, { ...EMPTY_CONTACT }]);
  };

  const handleRemoveContactSlot = (index) => {
    setDraftContacts((prev) => {
      const updated = prev.filter((_, idx) => idx !== index);
      return updated.length > 0 ? updated : [{ ...EMPTY_CONTACT }];
    });
  };

  const handleAddStabilizer = (textToAdd) => {
    const trimmed = (textToAdd ?? newStabilizer).trim();
    if (!trimmed) return;
    if (!draftStabilizers.includes(trimmed)) {
      setDraftStabilizers((prev) => [...prev, trimmed]);
    }
    if (textToAdd === undefined) {
      setNewStabilizer('');
    }
  };

  const handleRemoveStabilizer = (index) => {
    setDraftStabilizers((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSaveSupportNetwork = async (e) => {
    e.preventDefault();
    setSavingSupport(true);
    setSupportFeedback('');

    const cleanedContacts = draftContacts
      .map((c) => ({
        name: c.name.trim(),
        relation: c.relation.trim(),
        phone: c.phone.trim(),
      }))
      .filter((c) => c.name && c.phone)
      .slice(0, 2);

    const cleanedStabilizers = draftStabilizers
      .map((item) => item.trim())
      .filter(Boolean);

    const updatedNetwork = {
      contacts: cleanedContacts,
      stabilizers: cleanedStabilizers,
    };

    try {
      if (auth.currentUser) {
        const docRef = doc(db, 'users', auth.currentUser.uid);
        await setDoc(
          docRef,
          { support_network: updatedNetwork },
          { merge: true }
        );
      }
      setSupportNetwork(updatedNetwork);
      setSupportFeedback('Red de apoyo guardada correctamente.');
      setTimeout(() => {
        setShowSupportModal(false);
        setSupportFeedback('');
      }, 900);
    } catch (err) {
      console.error('Error guardando red de apoyo:', err);
      setSupportFeedback('No se pudo guardar. Inténtalo de nuevo.');
    } finally {
      setSavingSupport(false);
    }
  };

  const configuredContactsCount = supportNetwork.contacts.filter(
    (c) => c?.name?.trim() && c?.phone?.trim()
  ).length;
  const configuredStabilizersCount = supportNetwork.stabilizers.length;

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-4 md:p-8 pb-28">
      <div className="max-w-5xl mx-auto animate-fade-in">
        
        {/* --- HEADER DEL DASHBOARD --- */}
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              {isEn
                ? `Hello, ${fullName.split(' ')[0] || 'User'}!`
                : `¡Hola, ${fullName.split(' ')[0] || 'Usuario'}!`}
            </h1>
            <p className="text-gray-500 mt-2">
              {isEn ? 'Welcome to your personal wellness space.' : 'Bienvenido a tu espacio de bienestar personal.'}
            </p>
          </div>
          
          <div className="flex gap-3 flex-wrap">
            

             {/* BOTÓN SOS (NUEVO) */}
             <button 
               onClick={() => setShowCrisisModal(true)}
               className="px-4 py-2 bg-red-100 text-red-600 rounded-xl border border-red-200 shadow-sm hover:bg-red-200 flex items-center gap-2 transition-all font-bold animate-pulse"
               title="Ayuda Urgente"
             >
               <Phone size={18} className="fill-current"/>
               <span>SOS</span>
             </button>

             <button 
               onClick={() => onNavigate('about')}
               className="px-4 py-2 bg-white text-gray-600 rounded-xl border border-gray-200 shadow-sm hover:bg-gray-50 flex items-center gap-2 transition-all"
             >
               <Info size={18}/>
               <span className="hidden md:inline">Créditos</span>
             </button>
             
             <button 
               onClick={() => signOut(auth)}
               className="px-4 py-2 bg-white text-gray-500 rounded-xl border border-gray-200 hover:bg-gray-100 transition-all flex items-center gap-2"
             >
               <LogOut size={18}/>
             </button>
          </div>

          
        </header>

        {/* --- GRID DE WIDGETS --- */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
           
           {/* 1. CHAT */}
           <div 
              onClick={() => onNavigate('chat')}
              className="col-span-1 md:col-span-2 bg-gradient-to-br from-indigo-600 to-purple-700 rounded-3xl p-8 text-white shadow-xl shadow-indigo-200 cursor-pointer transform transition-all hover:scale-[1.01] group relative overflow-hidden"
           >
              <div className="absolute top-0 right-0 opacity-10 transform translate-x-10 -translate-y-10">
                 <MessageCircle size={200} />
              </div>
              <div className="relative z-10">
                 <div className="bg-white/20 w-fit p-3 rounded-2xl mb-4 backdrop-blur-sm">
                    <Sparkles size={24} className="text-yellow-300" />
                 </div>
                 <h2 className="text-2xl font-bold mb-2">Hablar con Health-AI</h2>
                 <p className="text-indigo-100 mb-6 max-w-md">
                    Tu asistente emocional disponible 24/7. Conversa, desahógate y recibe consejos basados en evidencia.
                 </p>
                 <span className="inline-flex items-center gap-2 bg-white text-indigo-700 px-5 py-2 rounded-full font-bold text-sm group-hover:bg-indigo-50 transition-colors">
                    Iniciar Conversación <MessageCircle size={16} />
                 </span>
              </div>
           </div>

           {/* 2. ESTADÍSTICAS */}
           <div 
              onClick={() => onNavigate('stats')}
              className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 cursor-pointer hover:border-indigo-200 transition-all group flex flex-col justify-between"
           >
              <div>
                 <div className="flex justify-between items-start mb-2">
                    <div className="p-2 bg-green-50 text-green-600 rounded-xl">
                       <BarChart2 size={24} />
                    </div>
                    {lastScore && (
                       <span className="text-xs font-bold bg-gray-100 text-gray-600 px-2 py-1 rounded-md">
                          Reciente
                       </span>
                    )}
                 </div>
                 <h3 className="text-lg font-bold text-gray-800">Mi Progreso</h3>
                 <p className="text-sm text-gray-500">
                    {lastScore ? `Estado: ${lastScore.interpretation}` : "Sin datos aún"}
                 </p>
              </div>
              <div className="h-24 w-full mt-4 opacity-50 group-hover:opacity-100 transition-opacity">
                 <ResponsiveContainer width="100%" height={96} minWidth={0}>
                    <AreaChart data={miniChartData}>
                       <Area type="monotone" dataKey="score" stroke="#4F46E5" fill="#E0E7FF" strokeWidth={2} />
                    </AreaChart>
                 </ResponsiveContainer>
              </div>
           </div>

           {/* 3. EVALUACIÓN */}
           <div 
              onClick={() => onNavigate('assessment')}
              className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 cursor-pointer hover:border-blue-200 transition-all"
           >
              <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl w-fit mb-4">
                 <ClipboardList size={32} />
              </div>
              <h3 className="text-xl font-bold text-gray-800 mb-2">Chequeo Emocional</h3>
              <p className="text-gray-500 text-sm mb-4">
                 Mide tus niveles de ansiedad, depresión y estrés con nuestro test clínico.
              </p>
              <span className="text-blue-600 font-bold text-sm flex items-center gap-1">
                 Empezar Test →
              </span>
           </div>

           {/* 4. RESPIRACIÓN (NUEVO WIDGET) */}
           <div 
              onClick={() => onNavigate('breathing')}
              className="md:col-span-2 bg-gradient-to-r from-teal-400 to-emerald-500 rounded-3xl p-6 text-white shadow-lg cursor-pointer hover:shadow-xl transition-all relative overflow-hidden group"
           >
              <div className="absolute right-0 bottom-0 opacity-20 transform translate-x-10 translate-y-10">
                 <Wind size={180} />
              </div>
              <div className="relative z-10 flex items-center justify-between">
                 <div>
                    <h3 className="text-2xl font-bold mb-2">Momento de Calma</h3>
                    <p className="text-teal-50 max-w-md">
                       ¿Sientes ansiedad ahora mismo? Entra aquí para un ejercicio guiado de respiración de 1 minuto.
                    </p>
                 </div>
                 <div className="bg-white/20 p-4 rounded-full backdrop-blur-md group-hover:scale-110 transition-transform">
                    <Wind size={32} className="text-white" />
                 </div>
              </div>
           </div>

           {/* 5. RED DE APOYO PERSONAL (SOS) */}
           <div
              onClick={openSupportConfig}
              className="md:col-span-3 bg-white rounded-3xl p-6 shadow-sm border border-gray-100 cursor-pointer hover:border-rose-200 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 group"
           >
              <div className="flex items-center gap-4">
                 <div className="p-3.5 bg-rose-50 text-rose-500 rounded-2xl group-hover:scale-110 transition-transform shrink-0">
                    <HeartHandshake size={32} />
                 </div>
                 <div>
                    <div className="flex items-center gap-2 flex-wrap">
                       <h3 className="text-xl font-bold text-gray-800">Mi Red de Apoyo (SOS)</h3>
                       <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-100">
                          {configuredContactsCount}/2 contactos • {configuredStabilizersCount} estrategias
                       </span>
                    </div>
                    <p className="text-gray-500 text-sm mt-1">
                       Configura hasta 2 contactos de confianza (llamada / WhatsApp) y tu lista personal para momentos críticos.
                    </p>
                 </div>
              </div>
              <span className="text-rose-600 font-bold text-sm shrink-0 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                 Configurar →
              </span>
           </div>

        </div>
        
      </div>

      {/* MODAL DE CRISIS */}
      <CrisisModal
        isOpen={showCrisisModal}
        onClose={() => setShowCrisisModal(false)}
        supportNetwork={supportNetwork}
        onConfigure={openSupportConfig}
      />

      {/* MODAL DE CONFIGURACIÓN DE RED DE APOYO */}
      {showSupportModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden relative">
            {/* Cabecera */}
            <div className="bg-rose-50 p-6 border-b border-rose-100 flex items-center gap-4 shrink-0">
              <div className="p-3 bg-rose-100 text-rose-600 rounded-full">
                <ShieldCheck size={28} />
              </div>
              <div className="pr-8">
                <h2 className="text-xl font-bold text-gray-800">
                  Configurar Red de Apoyo
                </h2>
                <p className="text-rose-600 text-xs font-medium">
                  Disponible al instante al presionar el botón SOS.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSupportModal(false)}
                aria-label="Cerrar configuración"
                className="absolute top-4 right-4 p-2 bg-white/70 hover:bg-white rounded-full transition-colors text-gray-500"
              >
                <X size={20} />
              </button>
            </div>

            {/* Formulario */}
            <form
              onSubmit={handleSaveSupportNetwork}
              className="p-6 space-y-6 overflow-y-auto"
            >
              {/* Sección 1: Contactos de confianza */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-gray-800">
                      Contactos de Confianza (máx. 2)
                    </h3>
                    <p className="text-xs text-gray-500">
                      Incluye código de país en el teléfono para habilitar WhatsApp (ej. +505 1234 5678).
                    </p>
                  </div>
                  {draftContacts.length < 2 && (
                    <button
                      type="button"
                      onClick={handleAddContactSlot}
                      className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 shrink-0 bg-indigo-50 px-3 py-1.5 rounded-xl"
                    >
                      <Plus size={14} /> Añadir otro contacto
                    </button>
                  )}
                </div>

                <div className="space-y-3">
                  {draftContacts.map((contact, idx) => (
                    <div
                      key={idx}
                      className="p-4 bg-gray-50 border border-gray-200 rounded-2xl space-y-2.5 relative"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                          Contacto {idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveContactSlot(idx)}
                          className="text-gray-400 hover:text-red-500 transition-colors p-1"
                          title="Eliminar contacto"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          placeholder="Nombre (ej. Mamá, Carlos)"
                          value={contact.name}
                          onChange={(e) =>
                            handleContactChange(idx, 'name', e.target.value)
                          }
                          className="w-full px-3 py-2 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-300"
                        />
                        <input
                          type="text"
                          placeholder="Relación (opcional)"
                          value={contact.relation}
                          onChange={(e) =>
                            handleContactChange(idx, 'relation', e.target.value)
                          }
                          className="w-full px-3 py-2 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-300"
                        />
                      </div>

                      <input
                        type="tel"
                        placeholder="Teléfono con codigo de país (ej. +505 1234 5678)"
                        value={contact.phone}
                        onChange={(e) =>
                          handleContactChange(idx, 'phone', e.target.value)
                        }
                        className="w-full px-3 py-2 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-300"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Sección 2: Lista personal de estabilización */}
              <div className="space-y-3 pt-4 border-t border-gray-100">
                <div>
                  <h3 className="text-sm font-bold text-gray-800">
                    Cosas que me ayudan a estabilizarme
                  </h3>
                  <p className="text-xs text-gray-500">
                    Crea una lista rápida de recordatorios o acciones que te calman en un momento crítico.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    placeholder="Ej. Escuchar música suave, abrazar a mi mascota..."
                    value={newStabilizer}
                    onChange={(e) => setNewStabilizer(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddStabilizer();
                      }
                    }}
                    className="w-full sm:flex-1 px-3.5 py-2.5 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-300"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddStabilizer()}
                    className="w-full sm:w-auto px-4 py-2.5 bg-teal-600 text-white text-sm font-bold rounded-xl hover:bg-teal-700 transition-colors flex items-center justify-center gap-1 shrink-0"
                  >
                    <Plus size={16} /> Agregar
                  </button>
                </div>

                {/* Sugerencias rápidas */}
                <div className="flex flex-wrap gap-1.5">
                  {STABILIZER_SUGGESTIONS.filter(
                    (s) => !draftStabilizers.includes(s)
                  ).map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => handleAddStabilizer(suggestion)}
                      className="text-xs px-2.5 py-1 bg-teal-50 text-teal-700 border border-teal-100 rounded-full hover:bg-teal-100 transition-colors"
                    >
                      + {suggestion}
                    </button>
                  ))}
                </div>

                {/* Lista actual */}
                {draftStabilizers.length > 0 && (
                  <ul className="space-y-2 max-h-40 overflow-y-auto pr-1">
                    {draftStabilizers.map((item, idx) => (
                      <li
                        key={`${item}-${idx}`}
                        className="flex items-center justify-between gap-2 px-3.5 py-2 bg-teal-50/50 border border-teal-100 rounded-xl text-sm text-gray-700"
                      >
                        <span className="truncate">{item}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveStabilizer(idx)}
                          className="text-gray-400 hover:text-red-500 transition-colors shrink-0"
                          title="Quitar elemento"
                        >
                          <X size={16} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {supportFeedback && (
                <p
                  className={`text-xs font-semibold text-center ${
                    supportFeedback.includes('No se pudo')
                      ? 'text-red-600'
                      : 'text-emerald-600'
                  }`}
                >
                  {supportFeedback}
                </p>
              )}

              {/* Botones de acción */}
              <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowSupportModal(false)}
                  className="px-4 py-2.5 text-sm font-semibold text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingSupport}
                  className="px-5 py-2.5 text-sm font-bold text-white bg-rose-600 rounded-xl hover:bg-rose-700 transition-colors flex items-center gap-1.5 disabled:opacity-60"
                >
                  <Check size={16} />
                  {savingSupport ? 'Guardando...' : 'Guardar Red de Apoyo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default ProfilePage;
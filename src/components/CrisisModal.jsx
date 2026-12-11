import React, { useState } from 'react';
import {
  Phone,
  X,
  AlertCircle,
  ExternalLink,
  MessageCircle,
  HeartHandshake,
  Sparkles,
  CheckCircle2,
  Circle,
  Settings,
} from 'lucide-react';

const formatPhoneForTel = (phone = '') => phone.replace(/[^\d+]/g, '');
const formatPhoneForWhatsApp = (phone = '') => phone.replace(/\D/g, '');

const WHATSAPP_DEFAULT_MESSAGE = encodeURIComponent(
  'Hola, estoy pasando por un momento difícil y me gustaría hablar contigo.'
);

const CrisisModal = ({
  isOpen,
  onClose,
  supportNetwork = { contacts: [], stabilizers: [] },
  onConfigure,
}) => {
  const [checkedItems, setCheckedItems] = useState({});

  if (!isOpen) return null;

  const handleClose = () => {
    setCheckedItems({});
    onClose();
  };

  const contacts = (supportNetwork?.contacts || []).filter(
    (c) => c?.name?.trim() && c?.phone?.trim()
  );
  const stabilizers = (supportNetwork?.stabilizers || []).filter((item) =>
    item?.trim()
  );

  const toggleStabilizer = (index) => {
    setCheckedItems((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden relative">
        {/* Cabecera Roja */}
        <div className="bg-red-50 p-6 border-b border-red-100 flex items-center gap-4 shrink-0">
          <div className="p-3 bg-red-100 text-red-600 rounded-full">
            <AlertCircle size={32} />
          </div>
          <div className="pr-8">
            <h2 className="text-xl font-bold text-gray-800">Ayuda Inmediata</h2>
            <p className="text-red-600 text-sm font-medium">
              No estás solo/a en esto.
            </p>
          </div>
          <button
            onClick={handleClose}
            aria-label="Cerrar modal de crisis"
            className="absolute top-4 right-4 p-2 bg-white/60 hover:bg-white rounded-full transition-colors text-gray-500"
          >
            <X size={20} />
          </button>
        </div>

        {/* Contenido con scroll */}
        <div className="p-6 space-y-6 overflow-y-auto">
          <p className="text-gray-600 text-sm leading-relaxed">
            Si sientes que estás en peligro o tienes pensamientos de hacerte
            daño, por favor contacta a servicios de emergencia o habla con
            alguien ahora mismo.
          </p>

          {/* 1. Líneas de Emergencia Generales */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400">
              Líneas de Emergencia
            </h3>

            {/* Botón de Emergencia Nacional */}
            <a
              href="tel:112" // Cambia esto según el número de tu país (911, 112, etc)
              className="flex items-center justify-between p-4 bg-red-600 text-white rounded-xl hover:bg-red-700 transition-all shadow-md group"
            >
              <div className="flex items-center gap-3">
                <Phone size={20} className="fill-current" />
                <span className="font-bold">Emergencias (112/911)</span>
              </div>
              <ExternalLink
                size={18}
                className="opacity-50 group-hover:opacity-100"
              />
            </a>

            {/* Teléfono de la Esperanza (Ejemplo España/Latam) */}
            <a
              href="tel:717003717"
              className="flex items-center justify-between p-4 bg-white border-2 border-gray-100 text-gray-700 rounded-xl hover:border-indigo-200 hover:text-indigo-600 transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span className="font-medium">Teléfono de la Esperanza</span>
              </div>
              <span className="text-sm font-bold">Llamar</span>
            </a>
          </div>

          {/* 2. Red de Apoyo Personal (Contactos de Confianza) */}
          <div className="space-y-3 pt-2 border-t border-gray-100">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-500 flex items-center gap-1.5">
                <HeartHandshake size={15} />
                Mis Contactos de Confianza
              </h3>
              {onConfigure && (
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onConfigure();
                  }}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 transition-colors"
                >
                  <Settings size={13} />
                  Configurar
                </button>
              )}
            </div>

            {contacts.length > 0 ? (
              <div className="space-y-2.5">
                {contacts.map((contact, idx) => {
                  const telPhone = formatPhoneForTel(contact.phone);
                  const waPhone = formatPhoneForWhatsApp(contact.phone);

                  return (
                    <div
                      key={`${contact.name}-${idx}`}
                      className="p-3.5 bg-indigo-50/60 border border-indigo-100 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-gray-800 truncate">
                          {contact.name}
                        </p>
                        <p className="text-xs text-gray-500 truncate">
                          {contact.relation
                            ? `${contact.relation} • ${contact.phone}`
                            : contact.phone}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={`tel:${telPhone}`}
                          className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 text-white text-xs font-bold rounded-xl hover:bg-indigo-700 transition-colors shadow-sm"
                        >
                          <Phone size={14} />
                          Llamar
                        </a>
                        {waPhone && (
                          <a
                            href={`https://wa.me/${waPhone}?text=${WHATSAPP_DEFAULT_MESSAGE}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1.5 px-3 py-2 bg-emerald-500 text-white text-xs font-bold rounded-xl hover:bg-emerald-600 transition-colors shadow-sm"
                          >
                            <MessageCircle size={14} />
                            WhatsApp
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-4 bg-gray-50 border border-dashed border-gray-200 rounded-2xl text-center">
                <p className="text-xs text-gray-500 mb-2">
                  Aún no has agregado contactos de confianza.
                </p>
                {onConfigure && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onConfigure();
                    }}
                    className="text-xs font-bold text-indigo-600 hover:underline"
                  >
                    Agregar 1 o 2 contactos en mi perfil →
                  </button>
                )}
              </div>
            )}
          </div>

          {/* 3. Lista Personal de Estabilización */}
          <div className="space-y-3 pt-2 border-t border-gray-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-teal-600 flex items-center gap-1.5">
              <Sparkles size={15} />
              Lo que me ayuda a estabilizarme
            </h3>

            {stabilizers.length > 0 ? (
              <ul className="space-y-2">
                {stabilizers.map((item, idx) => {
                  const isChecked = !!checkedItems[idx];
                  return (
                    <li key={`${item}-${idx}`}>
                      <button
                        type="button"
                        onClick={() => toggleStabilizer(idx)}
                        className={`w-full text-left p-3 rounded-xl border transition-all flex items-start gap-2.5 text-sm ${
                          isChecked
                            ? 'bg-teal-50 border-teal-200 text-teal-800 line-through opacity-75'
                            : 'bg-teal-50/40 border-teal-100 text-gray-700 hover:bg-teal-50'
                        }`}
                      >
                        {isChecked ? (
                          <CheckCircle2
                            size={18}
                            className="text-teal-600 shrink-0 mt-0.5"
                          />
                        ) : (
                          <Circle
                            size={18}
                            className="text-teal-400 shrink-0 mt-0.5"
                          />
                        )}
                        <span>{item}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-xs text-gray-400 italic">
                Puedes añadir recordatorios personales (música, respiración,
                lugares seguros) desde tu perfil.
              </p>
            )}
          </div>
        </div>

        {/* Pie */}
        <div className="bg-gray-50 p-4 text-center text-xs text-gray-400 border-t border-gray-100 shrink-0">
          Health-AI • Recursos de Crisis y Red de Apoyo
        </div>
      </div>
    </div>
  );
};

export default CrisisModal;
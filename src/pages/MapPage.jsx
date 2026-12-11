import React, { useState, useEffect, useCallback } from 'react';
import { MapPin, Navigation, Search, ExternalLink, Loader2, Building2 } from 'lucide-react';

const SEARCH_CATEGORIES = [
  { id: 'clinica', label: 'Clínicas Psicológicas', query: 'clinicas psicologicas' },
  { id: 'psicologo', label: 'Psicólogos cerca', query: 'psicologo' },
  { id: 'salud_mental', label: 'Salud Mental', query: 'centro de salud mental' },
  { id: 'urgencias', label: 'Urgencias / Hospital', query: 'hospital urgencias psiquiatria' },
];

/** Vista de mapa para localizar clínicas y centros de apoyo psicológico cercanos. */
const MapPage = () => {
  const [searchArea, setSearchArea] = useState('');
  const [activeCategory, setActiveCategory] = useState(SEARCH_CATEGORIES[0]);
  const [coords, setCoords] = useState(null);
  const [detectedAddress, setDetectedAddress] = useState('');
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');

  const handleUseMyLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationError('Tu navegador no soporta geolocalización. Escribe tu ciudad arriba.');
      return;
    }

    setLocating(true);
    setLocationError('');

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        setCoords({ lat, lng });

        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=es`
          );
          if (res.ok) {
            const data = await res.json();
            if (data.display_name) {
              setDetectedAddress(data.display_name);
            }
          }
        } catch {
          // Si falla la geocodificación inversa, se usan las coordenadas igualmente
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocationError('No pudimos acceder a tu ubicación. Activa el permiso o escribe tu ciudad.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  useEffect(() => {
    handleUseMyLocation();
  }, [handleUseMyLocation]);

  const buildMapQuery = () => {
    if (searchArea.trim()) {
      return `${activeCategory.query} en ${searchArea.trim()}`;
    }
    if (coords) {
      return `${activeCategory.query} cerca de ${coords.lat},${coords.lng}`;
    }
    return `${activeCategory.query} cerca de mi`;
  };

  const encodedQuery = encodeURIComponent(buildMapQuery());
  const embedUrl = `https://www.google.com/maps?q=${encodedQuery}&output=embed`;
  const externalMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodedQuery}`;

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-4 md:p-8 pb-28">
      <div className="max-w-5xl mx-auto animate-fade-in space-y-6">
        {/* Encabezado */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900 flex items-center gap-2">
              <MapPin className="text-indigo-600" size={28} />
              Clínicas Cercanas
            </h1>
            <p className="text-gray-500 text-sm md:text-base">
              Encuentra clínicas psicológicas y centros de apoyo cerca de tu ubicación.
            </p>
          </div>

          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={locating}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-indigo-600 text-white font-semibold text-sm shadow-md hover:bg-indigo-700 transition-all disabled:opacity-60"
          >
            <span key={locating ? 'locating' : 'idle'} className="inline-flex items-center">
              {locating ? <Loader2 size={18} className="animate-spin" /> : <Navigation size={18} />}
            </span>
            <span>{locating ? 'Ubicando...' : 'Usar mi ubicación'}</span>
          </button>
        </header>

        {/* Buscador por zona / ciudad */}
        <div className="bg-white p-4 rounded-3xl shadow-sm border border-gray-100 space-y-4">
          <div className="relative">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchArea}
              onChange={(e) => setSearchArea(e.target.value)}
              placeholder="Escribe tu ciudad, colonia o código postal (opcional)..."
              className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm text-gray-700 focus:ring-2 focus:ring-indigo-500 focus:bg-white outline-none transition-all"
            />
          </div>

          {/* Categorías rápidas */}
          <div className="flex flex-wrap gap-2">
            {SEARCH_CATEGORIES.map((cat) => {
              const selected = activeCategory.id === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                    selected
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  <Building2 size={14} />
                  {cat.label}
                </button>
              );
            })}
          </div>

          {locationError && (
            <p className="text-xs text-amber-600 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
              {locationError}
            </p>
          )}
          {coords && !searchArea.trim() && (
            <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2">
              <strong>Tu ubicación:</strong>{' '}
              {detectedAddress || `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`}
            </p>
          )}
        </div>

        {/* Mapa embebido */}
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="w-full h-[380px] md:h-[460px] bg-gray-100">
            <iframe
              title="Mapa de clínicas psicológicas cercanas"
              src={embedUrl}
              className="w-full h-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>

          <div className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white border-t border-gray-100">
            <p className="text-xs text-gray-500">
              ¿Quieres ver teléfonos, horarios o iniciar ruta GPS?
            </p>
            <a
              href={externalMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-semibold text-xs transition-colors"
            >
              Abrir en Google Maps <ExternalLink size={14} />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MapPage;

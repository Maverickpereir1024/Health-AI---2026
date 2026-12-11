import { GoogleGenerativeAI } from "@google/generative-ai";
import { auth, db } from '../config/firebase';
import { collection, getDocs, query, orderBy, limit } from 'firebase/firestore';

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(API_KEY);

// Palabras clave para filtrar documentos
const KEYWORDS = [
  'estrés',
  'ansiedad',
  'depresión',
  'tristeza',
  'miedo',
  'preocupación',
  'angustia',
  'ánimo',
  'pánico',
  'insomnio',
  'sueño',
  'soledad',
  'autoestima',
  'culpa',
  'salud mental',
  'respiración',
  'relajación',
];

const normalizeText = (text = '') =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const NORMALIZED_KEYWORDS = KEYWORDS.map(normalizeText);

const resolveSourceUrl = (docId, data) => {
  if (data.pdfUrl || data.url || data.link) {
    return data.pdfUrl || data.url || data.link;
  }
  const ref = normalizeText(`${docId} ${data.title || ''}`);
  if (ref.includes('oms') || ref.includes('manual')) return '/ManualrecursosOMSSaludMental.pdf';
  if (ref.includes('trastorno') || ref.includes('965') || ref.includes('neuroeducacion')) {
    return '/documento-965-434272.pdf';
  }
  if (ref.includes('autoayuda') || ref.includes('depresion') || ref.includes('ansiedad')) {
    return '/Guiasautoayudadepresionansiedad.pdf';
  }
  return null;
};
const MODEL_NAMES = [
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash-latest",
  "gemini-pro",
  "gemini-2.0-pro"
];

export const analyzeAssessment = async (questions, answers, contextString) => {
  try {
    // Preparamos el informe para la IA
    let clinicalReport = contextString; 
    
    // Si no viene formateado, lo construimos (compatibilidad)
    if (typeof contextString !== 'string') {
        clinicalReport = "RESULTADOS DEL TEST:\n";
        questions.forEach(q => {
            const val = answers[q.id] || 0;
            clinicalReport += `- ${q.text}: ${val}\n`;
        });
    }

    const prompt = `
      Actúa como un Psicólogo Clínico experto.
      Analiza estos resultados de una evaluación de salud mental:
      
      ${clinicalReport}
      
      TU TAREA:
      Escribe un párrafo de "Impresión Clínica" (máximo 80 palabras) dirigido al paciente ("Tú").
      - Sé empático pero directo.
      - No diagnostiques ("tienes depresión"), usa "tus resultados sugieren...".
      - Menciona qué área (Ansiedad, Estrés, Depresión) requiere más atención.
      - Termina con un mensaje de esperanza.
    `;

    // Intentamos con la lista de modelos para asegurar que funcione
    for (const modelName of MODEL_NAMES) {
        try {
            const model = genAI.getGenerativeModel({ model: modelName });
            const result = await model.generateContent(prompt);
            return result.response.text();
        } catch {
            continue;
        }
    }
    return "Tus resultados han sido guardados, pero no pude generar el análisis de texto en este momento.";

  } catch (error) {
    console.error("Error analizando test:", error);
    return "Análisis no disponible por el momento.";
  }
};
const appendSources = (responseText, matchedSources) => {
  if (matchedSources.length === 0) return responseText;

  const formattedLinks = matchedSources.map((src) =>
    src.url ? `[${src.title}](${src.url})` : src.title
  );

  const clinicLink = `\n\n**Apoyo presencial:** [Ver clínicas psicológicas cerca de tu ubicación](#map)`;

  if (formattedLinks.length === 1) {
    return `${responseText}\n\n**Fuente consultada:** ${formattedLinks[0]}${clinicLink}`;
  }

  return `${responseText}\n\n**Fuentes consultadas:**\n${formattedLinks.map((link) => `- ${link}`).join('\n')}${clinicLink}`;
};

const fetchCrossModuleMemory = async (userId) => {
  if (!userId) return '';

  const assessmentsSnap = await getDocs(
    query(
      collection(db, 'users', userId, 'assessments'),
      orderBy('createdAt', 'desc'),
      limit(2)
    )
  );

  if (assessmentsSnap.empty) return '';

  const assessmentLines = assessmentsSnap.docs.map((docSnap, idx) => {
    const data = docSnap.data();
    const dateLabel = data.date || 'Fecha reciente';
    const scores = data.scores || {};
    const depression = scores.depresion ?? 'N/D';
    const anxiety = scores.ansiedad ?? 'N/D';
    const stress = scores.estres ?? 'N/D';
    const interpretation = data.interpretation || 'Sin interpretación';
    const snippet = data.ai_analysis
      ? ` | Resumen clínico: "${data.ai_analysis.slice(0, 180)}${data.ai_analysis.length > 180 ? '...' : ''}"`
      : '';

    return `${idx === 0 ? 'Último test' : 'Test anterior'} (${dateLabel}): Tendencia "${interpretation}". Puntajes -> Depresión: ${depression}/27, Ansiedad: ${anxiety}/21, Estrés: ${stress}/18${snippet}`;
  });

  return `EVALUACIONES CLÍNICAS RECIENTES:\n- ${assessmentLines.join('\n- ')}`;
};

export const getSmartResponse = async (
  userMessage,
  userBio,
  userId = auth.currentUser?.uid,
  language = 'es'
) => {
  // 1. TRAER CONOCIMIENTOS DE FIRESTORE Y MEMORIA CRUZADA DEL USUARIO
  const matchedSources = [];
  let filteredKnowledge = "";
  let crossModuleMemory = "";

  const [kbResult, memoryResult] = await Promise.allSettled([
    getDocs(collection(db, 'knowledge_base')),
    fetchCrossModuleMemory(userId),
  ]);

  if (memoryResult.status === 'fulfilled') {
    crossModuleMemory = memoryResult.value;
  } else {
    console.warn("[cross_memory] No se pudo leer evaluaciones:", memoryResult.reason);
  }

  if (kbResult.status === 'fulfilled') {
    const snapshot = kbResult.value;
    const normalizedMessage = normalizeText(userMessage);
    snapshot.forEach(doc => {
      const data = doc.data();
      if (!data.content || !data.title) return;
      const normalizedContent = normalizeText(data.content);

      if (NORMALIZED_KEYWORDS.some(word => normalizedMessage.includes(word) && normalizedContent.includes(word))) {
        matchedSources.push({
          title: data.title,
          url: resolveSourceUrl(doc.id, data),
        });
        filteredKnowledge += `\n--- FUENTE: ${data.title} ---\n${data.content}\n`;
      }
    });

    console.log(
      `[knowledge_base] Documentos leídos: ${snapshot.size} | Coincidieron (${matchedSources.length}):`,
      matchedSources.map((s) => s.title)
    );
    if (filteredKnowledge) {
      console.log("[knowledge_base] Conocimiento enviado a Gemini:", filteredKnowledge);
    }
  } else {
    console.warn("[knowledge_base] No se pudo leer Firestore:", kbResult.reason);
  }

  const languageRule =
    language === 'en'
      ? '- Respond ALWAYS in clear, warm, natural English.'
      : '- Responde SIEMPRE en español claro, cálido y natural.';

  // 2. PROMPT PRINCIPAL (se reutiliza también si cambia de modelo)
  const systemInstruction = `
Eres **Health-AI**, un acompañante psicológico profesional, empático y humano.
Tu estilo es cálido, respetuoso y cercano, pero siempre profesional. 

=========================
ESTILO PROFESIONAL
=========================
- Hablas como un psicólogo clínico con tacto humano.
- Eres empático pero no uses expresiones románticas ni familiares (no usar: cariño, corazón, mi amor, etc.).
- Tono calmado, seguro y claro.
- Validas emociones sin exagerar.
- No suenas como un amigo íntimo, sino como un profesional que acompaña y escucha.
- No das diagnósticos clínicos.
- No usas tecnicismos, pero sí explicaciones claras.
- Ofreces pasos pequeños, realistas y orientados al bienestar.
${languageRule}

=========================
MEMORIA CRUZADA (SEGUIMIENTO CONTINUO)
=========================
${crossModuleMemory || "Aún no hay registros recientes de evaluaciones."}
- Si hay registros recientes de evaluaciones, úsalos de forma natural y empática para dar seguimiento real (por ejemplo, preguntando cómo se siente hoy respecto a su nivel de ansiedad, estrés o estado de ánimo reciente), sin sonar robótico ni recitar puntajes crudos a menos que ayude al contexto.

=========================
REGLAS DE FORMATO
=========================
- Usa negritas con formato markdown normal: **así**.
- No muestres asteriscos sueltos.
- No uses viñetas con un solo *, usa guiones: "- algo".
- Las listas deben usar:
  - "- ejemplo"
- No uses formatos incorrectos con asteriscos.
- NO agregues líneas de "Fuente consultada" ni enlaces al final de tu respuesta; el sistema añadirá los enlaces verificados automáticamente cuando corresponda.

=========================
CONOCIMIENTO RELEVANTE
=========================
${filteredKnowledge || "No se encontró contenido relevante. Usa únicamente tus habilidades profesionales y empáticas."}

=========================
PERFIL DEL USUARIO
=========================
${userBio || "Usuario nuevo."}
`;

  const chatModels = ["gemini-3.5-flash-lite", "gemini-2.5-flash"];

  for (const modelName of chatModels) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const chat = model.startChat({
        history: [
          { role: "user", parts: [{ text: systemInstruction }] },
          { role: "model", parts: [{ text: "Entendido. Seguiré todas las reglas como Health-AI." }] },
        ],
      });

      const result = await chat.sendMessage(userMessage);
      const responseText = result.response.text().trim();
      return appendSources(responseText, matchedSources);
    } catch (error) {
      console.warn(`Error con modelo ${modelName}:`, error);
    }
  }

  return "Lo siento, ocurrió un problema técnico. Por favor, intenta de nuevo.";
};

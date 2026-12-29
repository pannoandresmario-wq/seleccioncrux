import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production' || Boolean(process.env.K_SERVICE);

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function extractCitations(interaction: { steps?: Array<Record<string, unknown>> }) {
  const map = new Map<string, { url: string; title?: string }>();
  for (const step of interaction.steps ?? []) {
    if (step.type === 'model_output' && Array.isArray(step.content)) {
      for (const block of step.content as Array<Record<string, unknown>>) {
        if (block.type === 'text' && Array.isArray(block.annotations)) {
          for (const ann of block.annotations as Array<Record<string, unknown>>) {
            if (ann.type === 'url_citation' && typeof ann.url === 'string' && ann.url) {
              if (!map.has(ann.url)) {
                map.set(ann.url, {
                  url: ann.url,
                  title: typeof ann.title === 'string' ? ann.title : undefined,
                });
              }
            }
          }
        }
      }
    }
  }
  return Array.from(map.values());
}

function parseJsonSafe<T>(text: string | undefined, fallback: T): T {
  if (!text) return fallback;
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const match = trimmed.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    if (match) {
      try {
        return JSON.parse(match[0]) as T;
      } catch {
        return fallback;
      }
    }
    return fallback;
  }
}

function buildCvContentBlocks(
  promptText: string,
  cvFileBase64?: string,
  cvFileMimeType?: string
): Array<
  | { type: 'text'; text: string }
  | { type: 'document'; mime_type: string; data: string }
  | { type: 'image'; mime_type: string; data: string }
> {
  const blocks: Array<
    | { type: 'text'; text: string }
    | { type: 'document'; mime_type: string; data: string }
    | { type: 'image'; mime_type: string; data: string }
  > = [];

  if (cvFileBase64 && cvFileMimeType) {
    const cleanBase64 = cvFileBase64.includes(',')
      ? cvFileBase64.split(',')[1]
      : cvFileBase64;
    if (cleanBase64 && cleanBase64.length < 2_500_000) {
      if (cvFileMimeType.startsWith('image/')) {
        blocks.push({ type: 'image', mime_type: cvFileMimeType, data: cleanBase64 });
      } else if (cvFileMimeType === 'application/pdf') {
        blocks.push({ type: 'document', mime_type: 'application/pdf', data: cleanBase64 });
      }
    }
  }

  blocks.push({ type: 'text', text: promptText });
  return blocks;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Lightweight health check for Cloud Run
  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({ ok: true });
  });

  // --- WhatsApp Cloud API Status & Proxy ---
  app.get('/api/whatsapp/status', (_req: Request, res: Response) => {
    const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
    const apiVersion = process.env.WHATSAPP_API_VERSION?.trim() || 'v27.0';
    res.json({
      configured: Boolean(token && phoneNumberId),
      apiVersion,
    });
  });

  app.post('/api/whatsapp/send', async (req: Request, res: Response) => {
    try {
      const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
      const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
      const apiVersion = process.env.WHATSAPP_API_VERSION?.trim() || 'v27.0';

      if (!token || !phoneNumberId) {
        res.status(503).json({
          ok: false,
          code: 'NOT_CONFIGURED',
          error:
            'WhatsApp Cloud API no está configurada en el servidor. Define WHATSAPP_ACCESS_TOKEN y WHATSAPP_PHONE_NUMBER_ID en los secretos del entorno, o usa enlace directo (wa.me).',
        });
        return;
      }

      const rawTo = typeof req.body?.to === 'string' ? req.body.to : '';
      const rawBody = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
      const cleanTo = rawTo.replace(/\D/g, '');
      if (cleanTo.length < 8 || cleanTo.length > 16) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_PHONE',
          error: 'Número de teléfono inválido. Incluye código de país y área sin símbolos.',
        });
        return;
      }
      if (!rawBody || rawBody.length > 4096) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_BODY',
          error: 'El mensaje debe tener entre 1 y 4096 caracteres.',
        });
        return;
      }

      const endpoint = `https://graph.facebook.com/${apiVersion}/${encodeURIComponent(phoneNumberId)}/messages`;
      const metaRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: cleanTo,
          type: 'text',
          text: { preview_url: true, body: rawBody },
        }),
      });

      const payload = (await metaRes.json().catch(() => ({}))) as {
        messages?: Array<{ id?: string }>;
        error?: { message?: string };
      };

      if (!metaRes.ok) {
        res.status(metaRes.status >= 400 && metaRes.status < 600 ? metaRes.status : 502).json({
          ok: false,
          code: 'META_API_ERROR',
          error: payload?.error?.message || 'Error al enviar por WhatsApp Cloud API.',
        });
        return;
      }

      res.json({
        ok: true,
        messageId: payload?.messages?.[0]?.id || null,
        to: cleanTo,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        code: 'SERVER_ERROR',
        error: err instanceof Error ? err.message : 'Error interno en WhatsApp Cloud API.',
      });
    }
  });

  // --- AI Status ---
  app.get('/api/ai/status', (_req: Request, res: Response) => {
    res.json({ configured: Boolean(process.env.GEMINI_API_KEY?.trim()) });
  });

  // --- AI: Evaluate Fit Score (1-10) ---
  app.post('/api/ai/evaluate-fit', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        error: 'GEMINI_API_KEY no está configurada en los secretos del servidor.',
      });
      return;
    }

    try {
      const vacancyTitle = String(req.body?.vacancyTitle || 'Vacante').slice(0, 140);
      const requirements = String(req.body?.requirements || '').slice(0, 3000);
      const candidateName = String(req.body?.candidateName || 'Candidato').slice(0, 160);
      const cvText = String(req.body?.cvText || '').slice(0, 8000);
      const notes = String(req.body?.notes || '').slice(0, 2000);
      const cvFileBase64 = typeof req.body?.cvFileBase64 === 'string' ? req.body.cvFileBase64 : undefined;
      const cvFileMimeType = typeof req.body?.cvFileMimeType === 'string' ? req.body.cvFileMimeType : undefined;

      const prompt = [
        `Eres un especialista senior de selección de personal en Argentina.`,
        `Evalúa el grado de ajuste (fit) del candidato "${candidateName}" para la vacante "${vacancyTitle}".`,
        `REQUISITOS DE LA VACANTE:\n${requirements || 'No especificados (evalúa perfil general).'}`,
        `TEXTO / RESUMEN DEL CV:\n${cvText || 'Ver archivo adjunto si está presente.'}`,
        notes ? `NOTAS ADICIONALES:\n${notes}` : '',
        `Devuelve un puntaje entero de 1 (muy bajo ajuste) a 10 (ajuste excelente), un resumen de 1 oración en español, hasta 3 fortalezas breves y hasta 3 brechas o dudas.`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: buildCvContentBlocks(prompt, cvFileBase64, cvFileMimeType),
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              fitScore: { type: 'integer', description: 'Puntaje de 1 a 10' },
              summary: { type: 'string', description: 'Resumen conciso en español' },
              strengths: { type: 'array', items: { type: 'string' } },
              gaps: { type: 'array', items: { type: 'string' } },
            },
            required: ['fitScore', 'summary', 'strengths', 'gaps'],
          },
        },
      });

      const parsed = parseJsonSafe<{
        fitScore: number;
        summary: string;
        strengths: string[];
        gaps: string[];
      }>(interaction.output_text, {
        fitScore: 5,
        summary: 'Evaluación completada.',
        strengths: [],
        gaps: [],
      });

      const clampedScore = Math.max(1, Math.min(10, Math.round(Number(parsed.fitScore) || 5)));
      res.json({
        ok: true,
        fitScore: clampedScore,
        summary: String(parsed.summary || '').slice(0, 400),
        strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 4) : [],
        gaps: Array.isArray(parsed.gaps) ? parsed.gaps.slice(0, 4) : [],
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Error al evaluar el perfil con IA.',
      });
    }
  });

  // --- AI: Extract References from CV + Web Search Grounding for Company Contacts ---
  app.post('/api/ai/extract-references', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        error: 'GEMINI_API_KEY no está configurada en los secretos del servidor.',
      });
      return;
    }

    try {
      const companyQuery = typeof req.body?.companyName === 'string' ? req.body.companyName.trim().slice(0, 140) : '';
      const cvText = String(req.body?.cvText || '').slice(0, 8000);
      const cvFileBase64 = typeof req.body?.cvFileBase64 === 'string' ? req.body.cvFileBase64 : undefined;
      const cvFileMimeType = typeof req.body?.cvFileMimeType === 'string' ? req.body.cvFileMimeType : undefined;

      // Mode 1: Direct web search for a specific company's public contact info
      if (companyQuery && !cvText && !cvFileBase64) {
        const searchInteraction = await ai.interactions.create({
          model: 'gemini-helium',
          input: `Busca en internet los datos de contacto público general o de Recursos Humanos en Argentina de la empresa "${companyQuery}". Responde en español indicando únicamente teléfono, correo electrónico, sitio web o canal de contacto real encontrado (no inventes datos).`,
          tools: [{ type: 'google_search' }],
          store: false,
        });

        const sources = extractCitations(searchInteraction as { steps?: Array<Record<string, unknown>> });
        res.json({
          ok: true,
          mode: 'company_web_search',
          companyName: companyQuery,
          webSummary: searchInteraction.output_text || 'Sin resultados públicos encontrados.',
          sources,
        });
        return;
      }

      // Mode 2: Extract references from CV text/PDF first
      const extractPrompt = [
        'Analiza el CV y extrae todas las experiencias laborales y referencias de contacto (si figuran).',
        'Para cada empresa indica: companyName, period (ej: 03/2022 - 11/2024), contactName (nombre/sector si figura), email (si figura), phone (si figura).',
        'No inventes teléfonos ni correos que no aparezcan en el CV.',
        cvText ? `TEXTO DEL CV:\n${cvText}` : 'Revisa el archivo PDF/imagen adjunto.',
      ].join('\n\n');

      const extraction = await ai.interactions.create({
        model: 'gemini-helium',
        input: buildCvContentBlocks(extractPrompt, cvFileBase64, cvFileMimeType),
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                companyName: { type: 'string' },
                period: { type: 'string' },
                contactName: { type: 'string' },
                email: { type: 'string' },
                phone: { type: 'string' },
              },
              required: ['companyName'],
            },
          },
        },
      });

      const extracted = parseJsonSafe<
        Array<{ companyName: string; period?: string; contactName?: string; email?: string; phone?: string }>
      >(extraction.output_text, []);

      // For companies missing email AND phone, do Google Search grounding (max 2 companies per call for speed)
      const enriched = [];
      let searchCount = 0;
      for (const ref of extracted.slice(0, 6)) {
        let webSummary = '';
        let sources: Array<{ url: string; title?: string }> = [];
        const hasDirectContact = Boolean(ref.email?.trim() || ref.phone?.trim());
        if (!hasDirectContact && ref.companyName?.trim() && searchCount < 2) {
          searchCount += 1;
          try {
            const webRes = await ai.interactions.create({
              model: 'gemini-helium',
              input: `Busca en internet teléfono, mail institucional o contacto de RRHH en Argentina para la empresa "${ref.companyName}". Resume brevemente en 2 líneas sin inventar datos.`,
              tools: [{ type: 'google_search' }],
              store: false,
            });
            webSummary = webRes.output_text || '';
            sources = extractCitations(webRes as { steps?: Array<Record<string, unknown>> });
          } catch {
            webSummary = '';
          }
        }
        enriched.push({
          companyName: String(ref.companyName || '').trim(),
          period: String(ref.period || '').trim(),
          contactName: String(ref.contactName || '').trim(),
          email: String(ref.email || '').trim(),
          phone: String(ref.phone || '').trim(),
          source: hasDirectContact ? 'cv' : webSummary ? 'web' : 'cv_sin_contacto',
          webSummary,
          sources,
        });
      }

      res.json({ ok: true, mode: 'cv_extraction', references: enriched });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Error al extraer referencias con IA.',
      });
    }
  });

  // --- AI: Chatbot Booking Assistant (Swiss Medical style turn parser) ---
  app.post('/api/ai/parse-booking-reply', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        error: 'GEMINI_API_KEY no está configurada en los secretos del servidor.',
      });
      return;
    }

    try {
      const candidateName = String(req.body?.candidateName || 'Candidato').slice(0, 120);
      const stageName = String(req.body?.stageName || 'Entrevista').slice(0, 100);
      const replyText = String(req.body?.replyText || '').slice(0, 2000);
      const availableDates: string[] = Array.isArray(req.body?.availableDates) ? req.body.availableDates.slice(0, 20) : [];
      const availableTimes: string[] = Array.isArray(req.body?.availableTimes) ? req.body.availableTimes.slice(0, 24) : [];
      const locations: string[] = Array.isArray(req.body?.locations) ? req.body.locations.slice(0, 20) : [];
      const interviewers: string[] = Array.isArray(req.body?.interviewers) ? req.body.interviewers.slice(0, 20) : [];
      const todayAr = new Date().toLocaleDateString('es-AR', {
        timeZone: 'America/Argentina/Buenos_Aires',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });

      const prompt = [
        `Eres el asistente de turnos de selección (estilo chatbot de turnos) para ${candidateName} en la etapa "${stageName}".`,
        `Hoy en Argentina es ${todayAr}. Todas las respuestas y fechas al usuario van en formato argentino DD/MM/AAAA y 24 hs.`,
        `Fechas disponibles (ISO para agendar): ${availableDates.join(', ') || 'próximos días hábiles'}`,
        `Horarios disponibles (24hs): ${availableTimes.join(', ') || '09:00 a 18:00'}`,
        `Ubicaciones disponibles: ${locations.join(', ') || 'A confirmar'}`,
        `Entrevistadores disponibles: ${interviewers.join(', ') || 'Equipo RRHH'}`,
        `MENSAJE DEL CANDIDATO:\n"${replyText}"`,
        `Interpreta la intención: confirmar (si acepta o elige un día/hora concreto), reprogramar (si pide cambiar), rechazar (si desiste), o consulta (si pregunta algo o falta definir horario).`,
        `Si eligió fecha y hora válidas, readyToBook=true y devuelve date (YYYY-MM-DD) y time (HH:mm). Redacta replyMessage corto y amable en español argentino.`,
      ].join('\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              intent: { type: 'string', enum: ['confirmar', 'reprogramar', 'rechazar', 'consulta'] },
              readyToBook: { type: 'boolean' },
              dateIso: { type: 'string', description: 'Fecha YYYY-MM-DD si se detectó' },
              dateAr: { type: 'string', description: 'Fecha DD/MM/AAAA si se detectó' },
              time: { type: 'string', description: 'Horario HH:mm 24hs si se detectó' },
              location: { type: 'string' },
              replyMessage: { type: 'string' },
            },
            required: ['intent', 'readyToBook', 'replyMessage'],
          },
        },
      });

      const parsed = parseJsonSafe<{
        intent: 'confirmar' | 'reprogramar' | 'rechazar' | 'consulta';
        readyToBook: boolean;
        dateIso?: string;
        dateAr?: string;
        time?: string;
        location?: string;
        replyMessage: string;
      }>(interaction.output_text, {
        intent: 'consulta',
        readyToBook: false,
        replyMessage: 'Gracias por responder. ¿Qué día y horario te queda mejor?',
      });

      res.json({ ok: true, result: parsed });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Error al interpretar la respuesta con IA.',
      });
    }
  });

  // --- AI: Suggest Top Matching Candidates from Talent Pool ---
  app.post('/api/ai/suggest-candidates', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        error: 'GEMINI_API_KEY no está configurada en los secretos del servidor.',
      });
      return;
    }

    try {
      const vacancyTitle = String(req.body?.vacancyTitle || 'Vacante').slice(0, 140);
      const requirements = String(req.body?.requirements || '').slice(0, 2500);
      const pool: Array<{ id: string; fullName: string; summary: string }> = Array.isArray(req.body?.pool)
        ? req.body.pool.slice(0, 40)
        : [];

      if (pool.length === 0) {
        res.json({ ok: true, suggestions: [] });
        return;
      }

      const listText = pool
        .map((c) => `- id: ${c.id} | nombre: ${c.fullName} | perfil: ${c.summary.slice(0, 300)}`)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Vacante: "${vacancyTitle}"\nRequisitos:\n${requirements}\n\nBase de talentos:\n${listText}\n\nOrdena los mejores candidatos (máximo 5) devolviendo id, fitScore (1 a 10) y reason (1 línea en español).`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                fitScore: { type: 'integer' },
                reason: { type: 'string' },
              },
              required: ['id', 'fitScore', 'reason'],
            },
          },
        },
      });

      const suggestions = parseJsonSafe<Array<{ id: string; fitScore: number; reason: string }>>(
        interaction.output_text,
        []
      );

      res.json({
        ok: true,
        suggestions: suggestions
          .map((s) => ({
            id: s.id,
            fitScore: Math.max(1, Math.min(10, Math.round(Number(s.fitScore) || 5))),
            reason: String(s.reason || '').slice(0, 200),
          }))
          .slice(0, 5),
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Error al sugerir candidatos.',
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SeleccionCrux server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

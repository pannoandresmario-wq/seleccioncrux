import { ArrowLeft, FileText, ShieldCheck } from 'lucide-react';

export type LegalDocType = 'privacidad' | 'condiciones';

interface LegalPageProps {
  docType: LegalDocType;
  onBack: () => void;
  onSwitchDoc: (next: LegalDocType) => void;
}

export function LegalPage({ docType, onBack, onSwitchDoc }: LegalPageProps) {
  const isPrivacy = docType === 'privacidad';
  const lastUpdated = '29/12/2026';

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FA] text-[#0F172A]">
      {/* Simple Header */}
      <header className="h-16 bg-white border-b border-[#E2E8F0] sticky top-0 z-20">
        <div className="max-w-4xl mx-auto h-full px-6 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F4C5C] hover:text-[#0B3A47] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver a SeleccionCrux
          </button>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#0F4C5C] to-[#0891B2] text-white flex items-center justify-center font-display font-bold text-[11px]">
              SC
            </div>
            <span className="font-display font-bold text-sm text-[#0F172A]">SeleccionCrux</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-6 py-10">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
          <div className="px-6 sm:px-8 py-6 bg-gradient-to-r from-[#0B3A47] to-[#0F4C5C] text-white flex items-start justify-between gap-4 flex-wrap">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-cyan-100 text-xs font-semibold">
                {isPrivacy ? <ShieldCheck className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                Documentación legal
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold">
                {isPrivacy ? 'Política de Privacidad' : 'Condiciones de Uso'}
              </h1>
              <p className="text-xs text-cyan-100/90">Última actualización: {lastUpdated}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSwitchDoc('privacidad')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  isPrivacy
                    ? 'bg-white text-[#0F4C5C]'
                    : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                Privacidad
              </button>
              <button
                type="button"
                onClick={() => onSwitchDoc('condiciones')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  !isPrivacy
                    ? 'bg-white text-[#0F4C5C]'
                    : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                Condiciones
              </button>
            </div>
          </div>

          <div className="px-6 sm:px-8 py-8 space-y-6 text-sm text-[#334155] leading-relaxed">
            {isPrivacy ? (
              <>
                <section className="space-y-2">
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">1. Información general</h2>
                  <p>
                    SeleccionCrux es una plataforma web de gestión de procesos de selección de personal. Esta Política de Privacidad describe cómo se recopilan, utilizan, almacenan y protegen los datos personales de usuarios del equipo de reclutamiento y de candidatos que se postulan a través de la portada pública, en cumplimiento con la Ley N.º 25.326 de Protección de Datos Personales de la República Argentina.
                  </p>
                </section>

                <section className="space-y-2">
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">2. Datos que recopilamos</h2>
                  <ul className="list-disc pl-5 space-y-1.5">
                    <li>
                      <strong>Usuarios autorizados (equipo de selección):</strong> nombre, correo electrónico de cuenta Google y rol asignado dentro de la plataforma para gestionar el acceso y permisos.
                    </li>
                    <li>
                      <strong>Candidatos:</strong> nombre, apellido, CUIL, teléfono, correo electrónico, currículum vitae (archivo adjunto o enlace), notas de entrevistas, historial de etapas y referencias laborales proporcionadas durante el proceso de selección.
                    </li>
                    <li>
                      <strong>Datos de referencias laborales:</strong> nombre, sector, correo electrónico y teléfono de contactos de referencia cargados por el candidato o el equipo de reclutamiento.
                    </li>
                  </ul>
                </section>

                <section className="space-y-2">
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">3. Uso de APIs de Google (Gmail y Google Calendar)</h2>
                  <p>
                    Cuando un usuario autorizado (administrador o reclutador) otorga su consentimiento explícito mediante Google OAuth, SeleccionCrux utiliza únicamente los permisos mínimos necesarios para:
                  </p>
                  <ul className="list-disc pl-5 space-y-1.5">
                    <li>
                      <strong>Gmail (`gmail.send`):</strong> enviar correos electrónicos de coordinación de entrevistas, solicitud de referencias y notificaciones internas únicamente cuando el usuario confirma la acción dentro de la app. SeleccionCrux no lee ni almacena la bandeja de entrada personal.
                    </li>
                    <li>
                      <strong>Google Calendar (`calendar.events`):</strong> crear eventos de entrevistas o exámenes e invitar a los participantes confirmados por el reclutador.
                    </li>
                  </ul>
                  <p className="rounded-xl bg-cyan-50 border border-cyan-200 p-3.5 text-xs text-[#0B3A47]">
                    <strong>Política de Uso Limitado de Google:</strong> el uso y la transferencia de información recibida de las APIs de Google por parte de SeleccionCrux cumplen con la Política de Datos de Usuario de los Servicios de API de Google, incluidos los requisitos de Uso Limitado. Los tokens temporales de acceso se mantienen únicamente en memoria durante la sesión activa y no se almacenan en el navegador ni se comparten con terceros con fines publicitarios.
                  </p>
                </section>

                <section className="space-y-2">
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">4. Procesamiento automatizado e inteligencia artificial</h2>
                  <p>
                    SeleccionCrux puede asistir al equipo de selección mediante funciones de inteligencia artificial para estimar el grado de afinidad (Fit) entre un CV y los requisitos de una vacante, interpretar respuestas de coordinación de turnos y extraer referencias laborales del CV. Estas herramientas sirven únicamente como apoyo informativo y toda decisión de selección es realizada por personas.
                  </p>
                </section>

                <section className="space-y-2">
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">5. Seguridad y conservación</h2>
                  <p>
                    Los datos se almacenan en infraestructura en la nube con controles de acceso por rol (Administrador, Reclutador, Entrevistador y Solo lectura). Solo los miembros autorizados y asignados a cada vacante pueden consultar la información de sus candidatos.
                  </p>
                </section>

                <section className="space-y-2">
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">6. Derechos de los titulares y contacto</h2>
                  <p>
                    Cualquier candidato o usuario puede solicitar el acceso, rectificación, actualización o eliminación de sus datos personales, así como revocar los permisos de Google en cualquier momento desde la configuración de seguridad de su cuenta de Google. Para ejercer estos derechos, comunicate con el administrador de tu organización dentro de SeleccionCrux.
                  </p>
                </section>
              </>
            ) : (
              <>
                <section className="space-y-2">
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">1. Aceptación de las condiciones</h2>
                  <p>
                    Al acceder o utilizar SeleccionCrux, ya sea como usuario autorizado de un equipo de selección o como candidato que envía una postulación pública, aceptás estas Condiciones de Uso y la Política de Privacidad vigente.
                  </p>
                </section>

                <section className="space-y-2">
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">2. Uso permitido de la plataforma</h2>
                  <p>
                    SeleccionCrux está destinada exclusivamente a la gestión legítima de procesos de búsqueda y selección de personal. Queda prohibido utilizar la plataforma para enviar comunicaciones no solicitadas masivas (spam), cargar contenido ilícito, suplantar identidades o intentar acceder a vacantes o datos de terceros sin autorización.
                  </p>
                </section>

                <section className="space-y-2">
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">3. Cuentas, roles y responsabilidades</h2>
                  <p>
                    El acceso de los miembros del equipo se gestiona mediante autenticación con cuenta de Google y asignación de roles por parte de un administrador. Cada usuario es responsable de mantener segura su cuenta de Google y de utilizar los datos de candidatos únicamente para los fines de la búsqueda laboral correspondiente.
                  </p>
                </section>

                <section className="space-y-2">
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">4. Integraciones de terceros</h2>
                  <p>
                    Las funciones de correo electrónico, agenda y mensajería utilizan servicios externos como Gmail, Google Calendar y WhatsApp. Cada envío o creación de evento requiere confirmación explícita del usuario dentro de SeleccionCrux y está sujeto también a los términos y políticas de dichos proveedores.
                  </p>
                </section>

                <section className="space-y-2">
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">5. Postulaciones públicas y veracidad de datos</h2>
                  <p>
                    Los candidatos que completan su Perfil en las vacantes activas declaran que la información y documentación adjunta (como el CV) son veraces y autorizan su revisión por el equipo de selección de la vacante correspondiente.
                  </p>
                </section>

                <section className="space-y-2">
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">6. Asistencia por IA y limitación de responsabilidad</h2>
                  <p>
                    Los puntajes de afinidad, resúmenes y sugerencias generados automáticamente son orientativos. El equipo de reclutamiento conserva plena responsabilidad por las evaluaciones finales, comunicaciones enviadas y decisiones de contratación. El servicio se ofrece tal cual está disponible y puede actualizarse periódicamente para mejorar su funcionamiento y seguridad.
                  </p>
                </section>

                <section className="space-y-2">
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">7. Modificaciones</h2>
                  <p>
                    Estas Condiciones de Uso pueden actualizarse cuando se incorporen nuevas funcionalidades o requisitos legales. La fecha de última actualización siempre figurará en la parte superior de esta página.
                  </p>
                </section>
              </>
            )}
          </div>
        </div>
      </main>

      <footer className="py-4 px-6 border-t border-[#E2E8F0] bg-white text-[11px] text-[#94A3B8]">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>SeleccionCrux</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onSwitchDoc('privacidad')}
              className={`hover:text-[#0F4C5C] transition-colors cursor-pointer ${isPrivacy ? 'font-semibold text-[#64748B]' : ''}`}
            >
              Política de privacidad
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onSwitchDoc('condiciones')}
              className={`hover:text-[#0F4C5C] transition-colors cursor-pointer ${!isPrivacy ? 'font-semibold text-[#64748B]' : ''}`}
            >
              Condiciones de uso
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

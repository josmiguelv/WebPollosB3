import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, CheckCircle2, ClipboardList, FileLock2, LockKeyhole, Mail, ShieldCheck, UserRoundX } from 'lucide-react';
import { SiteLink } from '@/lib/navigation';
import './legal-pages.css';

const SUPPORT = 'soporte@integra-b2g.com';
const REVIEW_DATE = '30 de noviembre de 2026';
type RequestKind = 'Eliminar mi cuenta y los datos personales asociados' | 'Solicitar eliminación de datos sin tener una cuenta' | 'Consultar sobre mis datos personales';
type AccountKind = 'Cuenta Google' | 'Número de teléfono' | 'Invitado' | 'No recuerdo';
type RequestDraft = { name: string; email: string; phone: string; account: AccountKind; kind: RequestKind; notes: string; voluntary: boolean };
const EMPTY_DRAFT: RequestDraft = {
  name: '', email: '', phone: '', account: 'Cuenta Google',
  kind: 'Eliminar mi cuenta y los datos personales asociados', notes: '', voluntary: false,
};
function LegalHeader({ section, title, subtitle }: { section: string; title: string; subtitle: string }) {
  return <header className="b3-legal-hero">
    <div className="b3-legal-hero-inner">
      <p className="b3-legal-eyebrow"><ShieldCheck size={17} aria-hidden="true"/> POLLOS B3 / {section}</p>
      <h1>{title}</h1>
      <p className="b3-legal-hero-subtitle">{subtitle}</p>
      <div className="b3-legal-meta"><span>Documento en revisión legal</span><span>Actualizado: {REVIEW_DATE}</span></div>
    </div>
  </header>;
}
function ReviewNotice() {
  return <aside className="b3-legal-review" role="note">
    <FileLock2 size={21} aria-hidden="true"/>
    <div><strong>Información preparada para revisión, no aprobada para publicación definitiva.</strong>
      <p>Está pendiente confirmar la identidad legal del responsable de los datos de Pollos B3, los plazos de conservación y el procedimiento completo de eliminación. Hasta su aprobación, no debe registrarse esta versión en Google Play Console.</p>
    </div>
  </aside>;
}
function ParagraphSection({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return <section className="b3-legal-section" id={id}><h2>{title}</h2>{children}</section>;
}
function ContactStrip() {
  return <div className="b3-legal-contact">
    <Mail size={23} aria-hidden="true"/>
    <div><strong>Canal de contacto para privacidad</strong><a href={'mailto:' + SUPPORT}>{SUPPORT}</a><small>Indica «Pollos B3 / Privacidad» en el asunto. Nunca envíes contraseñas ni códigos bancarios.</small></div>
  </div>;
}

export function PrivacyPage() {
  return <div className="b3-legal-page">
    <LegalHeader section="PRIVACIDAD" title="Política de privacidad" subtitle="Información sobre el tratamiento de datos personales en la aplicación Pollos B3 y sus servicios de atención y pedidos."/>
    <div className="b3-legal-container">
      <ReviewNotice/>
      <div className="b3-legal-content">
        <ParagraphSection title="1. Quiénes intervienen">
          <p><strong>Pollos B3</strong> es el servicio de pollería para el que funciona esta aplicación. La identificación legal de la empresa que determina los fines y medios del tratamiento de datos personales (razón social, RUC y domicilio) <strong>está pendiente de confirmación</strong>; no debe confundirse con la empresa desarrolladora.</p>
          <p><strong>Desarrollador y publicador de la aplicación:</strong> INTEGRA B2G, CORPORACION INTEGRAL DE SERVICIOS Y BIENES S.A.C., RUC 20614767597, Perú. INTEGRA B2G provee tecnología, sin que su condición de desarrollador implique por sí sola que sea responsable de todos los tratamientos.</p>
          <p>Contacto de soporte y consultas sobre privacidad: <a href={'mailto:' + SUPPORT}>{SUPPORT}</a>. Es necesario validar contractualmente los roles de Pollos B3, INTEGRA B2G y los operadores tecnológicos antes de publicar el documento definitivo.</p>
        </ParagraphSection>
        <ParagraphSection title="2. Qué datos se utilizan">
          <p>Dependiendo de las funciones que utilices, la aplicación puede tratar:</p>
          <ul>
            <li><strong>Identificación y contacto:</strong> nombres, apellidos, número de teléfono, correo electrónico, y datos que incorpores en tu perfil o formulario de pedido. El inventario de campos como DNI o fecha de nacimiento requiere revisión final del flujo de publicación.</li>
            <li><strong>Entregas:</strong> direcciones, distrito, referencias y ubicación geográfica cuando eliges compartirla o utilizar funciones de localización.</li>
            <li><strong>Pedidos:</strong> productos, cantidades, dirección o sede elegida, importe, modalidad, estado, método de pago e historial disponible.</li>
            <li><strong>Pagos:</strong> imágenes de comprobantes cuando optas por un medio que requiere validación del asesor, como Yape o Plin.</li>
            <li><strong>Atención:</strong> mensajes, fotos compartidas con el asesor, comentarios y respuestas a encuestas voluntarias.</li>
            <li><strong>Cuenta y notificaciones:</strong> identificadores de autenticación Google/Firebase, preferencias, identificadores de interacción y tokens técnicos necesarios para las notificaciones.</li>
          </ul>
          <p>Parte de la información —como direcciones favoritas, preferencias o algunos registros del historial— puede guardarse en el propio dispositivo. Los datos de pedidos, comprobantes, conversaciones y notificaciones que la aplicación envía por HTTPS pueden procesarse en servicios remotos. Borrar los datos del dispositivo no supone borrar automáticamente la información remota.</p>
          <p>Las categorías exactas declaradas a Google Play deben cotejarse con la compilación final, sus SDK y los servicios efectivamente activos; no se afirma que todos los campos anteriores se soliciten en cada recorrido.</p>
        </ParagraphSection>
        <ParagraphSection title="3. Para qué se utilizan los datos">
          <ul>
            <li>Presentar la carta y consultar sedes, horarios y disponibilidad.</li>
            <li>Validar, preparar, coordinar, entregar y dar seguimiento a pedidos y reservas disponibles.</li>
            <li>Gestionar medios de pago y revisar comprobantes enviados voluntariamente.</li>
            <li>Habilitar la comunicación con agentes y el envío de imágenes relacionadas con el pedido.</li>
            <li>Permitir el acceso con Google, las preferencias locales y las notificaciones operativas.</li>
            <li>Recibir encuestas, resolver consultas y gestionar derechos de protección de datos.</li>
          </ul>
          <p>Las notificaciones comerciales son distintas de las operativas y deben quedar sujetas a la autorización aplicable. La base jurídica concreta de cada tratamiento requiere validación del responsable legal; no se presupone consentimiento para promociones.</p>
        </ParagraphSection>
        <ParagraphSection title="4. Ubicación y permisos">
          <p>La aplicación contempla permisos de ubicación precisa y aproximada para funciones de dirección y cobertura, y permiso de notificaciones cuando lo exige Android. Puedes denegar el acceso a la ubicación y escribir una dirección manualmente. Puedes modificar esos permisos desde los ajustes de Android.</p>
          <p>El manifiesto fuente revisado no declara el permiso de ubicación en segundo plano. La revisión final debe incluir el manifiesto fusionado y las bibliotecas de la compilación que se publicará.</p>
        </ParagraphSection>
        <ParagraphSection title="5. Pagos, imágenes y conversaciones">
          <p>La configuración publicada de Pollos B3 contempla <strong>Yape, Plin y efectivo</strong> según la modalidad y sede; los métodos disponibles se muestran desde el Integrador. El uso de un comprobante permite al personal comprobar el pago. No se declara procesamiento directo de tarjetas bancarias sin verificar su implementación.</p>
          <p>Cuando la atención lo permite, puedes enviar y recibir mensajes e imágenes relacionados con la solicitud. Evita compartir contraseñas, números completos de tarjeta, claves bancarias o información innecesariamente sensible en conversaciones o fotografías.</p>
        </ParagraphSection>
        <ParagraphSection title="6. Servicios y destinatarios">
          <p>Según las operaciones verificadas en Android, participan la aplicación, el <strong>Integrador</strong> de INTEGRA B2G, <strong>TU VERSO</strong> para el canal MOBILE_APP y servicios de <strong>Google Firebase</strong> para autenticación y notificaciones. La infraestructura de alojamiento y otras dependencias requieren inventario jurídico y técnico definitivo.</p>
          <p>Los países de tratamiento, posibles transferencias internacionales, contratos entre las partes y régimen de subencargados deben confirmarse. No se afirma que toda la información se aloje exclusivamente en Perú.</p>
        </ParagraphSection>
        <ParagraphSection title="7. Seguridad">
          <p>El cliente Android utiliza conexiones HTTPS para intercambiar información con los servicios autorizados. Se revisaron mecanismos de autenticación para Google y validación de identificadores de interacción y archivos. Las protecciones del backend, el almacenamiento y los permisos reales requieren auditoría final. Ningún sistema puede garantizar seguridad absoluta.</p>
        </ParagraphSection>
        <ParagraphSection title="8. Conservación y eliminación" id="conservacion">
          <p>Las cuentas, perfiles, pedidos, comprobantes, conversaciones, imágenes, encuestas, identificadores, registros técnicos y copias de seguridad pueden tener períodos diferentes de conservación. <strong>Los plazos exactos todavía no han sido aprobados</strong> y no se publicarán períodos inventados.</p>
          <p>Tras una solicitud válida, se evaluará la supresión de la información que corresponda y la conservación estrictamente exigida por obligaciones tributarias, contractuales, regulatorias o de seguridad, debidamente documentadas y comunicadas al titular.</p>
        </ParagraphSection>
        <ParagraphSection title="9. Tus derechos y cómo ejercerlos">
          <p>De acuerdo con la Ley N.º 29733 y su Reglamento aprobado por el Decreto Supremo N.º 016-2024-JUS, puedes consultar el tratamiento de tu información y ejercer los derechos aplicables de información, acceso, rectificación, cancelación u oposición, así como revocar consentimientos cuando corresponda.</p>
          <p>Para iniciar una solicitud utiliza la página de eliminación o escribe a soporte. La atención requiere comprobar proporcionalmente tu identidad, sin que el número de teléfono por sí solo constituya prueba de titularidad. Si no obtienes atención adecuada, puedes acudir a la Autoridad Nacional de Protección de Datos Personales.</p>
          <SiteLink to="/eliminar-cuenta" className="b3-legal-action"><UserRoundX size={20} aria-hidden="true"/> Solicitar eliminación de mi cuenta y datos <ArrowRight size={18} aria-hidden="true"/></SiteLink>
        </ParagraphSection>
        <ParagraphSection title="10. Actualizaciones">
          <p>Versión de revisión <strong>0.1</strong>, preparada el {REVIEW_DATE}. La fecha de entrada en vigor definitiva se fijará cuando el responsable legal apruebe el texto. Las modificaciones relevantes se comunicarán a través de los canales que correspondan, según sus efectos y requisitos legales.</p>
        </ParagraphSection>
      </div>
      <ContactStrip/>
      <nav className="b3-legal-next" aria-label="Más información"><SiteLink to="/eliminar-cuenta">Ir a eliminación de cuenta <ArrowRight size={17}/></SiteLink><SiteLink to="/carta">Volver a la Carta</SiteLink></nav>
    </div>
  </div>;
}

function makeEmailHref(request: RequestDraft): string {
  // This URL is a mailto: only. No PII goes to a website URL or analytics.
  const body = [
    'Solicitud sobre datos personales — Pollos B3',
    'Tipo de solicitud: ' + request.kind,
    'Método de acceso: ' + request.account,
    'Nombre (opcional): ' + (request.name.trim() || 'No proporcionado'),
    'Correo de contacto: ' + request.email.trim(),
    'Teléfono asociado (opcional): ' + (request.phone.trim() || 'No proporcionado'),
    'Observaciones (opcional): ' + (request.notes.trim() || 'Ninguna'),
    '',
    'Solicito iniciar este trámite. Sé que será necesario verificar mi identidad antes de cualquier eliminación.',
    'No incluyo contraseñas ni datos bancarios.',
  ].join('\n');
  const subject = '[POLLOS B3] Solicitud de privacidad y eliminación de cuenta';
  return 'mailto:' + SUPPORT + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
}

export function AccountDeletionPage() {
  const [form, setForm] = useState<RequestDraft>(EMPTY_DRAFT);
  const [handoff, setHandoff] = useState(false);
  const [error, setError] = useState('');
  const [copyOk, setCopyOk] = useState(false);
  const update = <K extends keyof RequestDraft>(key: K, value: RequestDraft[K]) => {
    setForm(prev => ({ ...prev, [key]: value }));
    setHandoff(false);
    setError('');
    setCopyOk(false);
  };
  const href = useMemo(() => makeEmailHref(form), [form]);
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim());
  const validPhone = form.phone.trim().length === 0 || /^\+?[0-9 ()-]{7,22}$/.test(form.phone.trim());
  const validate = () => {
    if (!validEmail) { setError('Ingresa un correo electrónico válido para recibir la respuesta.'); return false; }
    if (!validPhone) { setError('Revisa el formato del teléfono o deja el campo vacío.'); return false; }
    if (!form.voluntary) { setError('Confirma que realizas voluntariamente esta solicitud.'); return false; }
    if (!form.kind || !form.account) { setError('Completa el tipo de solicitud y la modalidad de acceso.'); return false; }
    return true;
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!validate()) return;
    setError('');
    setHandoff(true);
    // Only opens a user-controlled mail client; never claims the request was delivered.
    window.location.href = href;
  };
  const copy = async () => {
    if (!validate()) return;
    try {
      const body = decodeURIComponent(href.split('&body=')[1] || '');
      await navigator.clipboard.writeText(body);
      setCopyOk(true);
    } catch {
      setError('No se pudo copiar automáticamente. Utiliza el enlace de correo o escribe a soporte.');
    }
  };
  return <div className="b3-legal-page">
    <LegalHeader section="CONTROL DE DATOS" title="Eliminación de cuenta y datos personales" subtitle="Puedes solicitar la eliminación de tu cuenta de Pollos B3 y de los datos personales asociados. Algunas transacciones o registros podrían conservarse cuando exista una obligación legal debidamente justificada."/>
    <div className="b3-legal-container">
      <ReviewNotice/>
      <div className="b3-legal-grid">
        <div className="b3-legal-info">
          <ParagraphSection title="¿Qué puedes solicitar?">
            <p>Puedes pedir la eliminación de tu cuenta Google asociada a Pollos B3, solicitar la supresión de datos relacionados con pedidos realizados como invitado o consultar sobre tu información.</p>
            <p>La revisión abarca, cuando corresponda, perfiles, direcciones, pedidos, comprobantes, mensajes, imágenes y notificaciones vinculados a la identidad verificada. No se eliminará automáticamente información de terceros o pedidos ajenos.</p>
          </ParagraphSection>
          <ParagraphSection title="¿Qué podría conservarse?">
            <p>Solo los datos que deban mantenerse por obligaciones legales justificadas, prevención de fraude, ejercicio de derechos u otros supuestos aplicables. Los plazos específicos de conservación están pendientes de validación y no se presumen.</p>
          </ParagraphSection>
          <ParagraphSection title="Cómo funciona la solicitud">
            <ol>
              <li>Completa los datos mínimos y pulsa «Enviar solicitud».</li>
              <li>Tu aplicación de correo abrirá un mensaje dirigido a soporte. <strong>Debes pulsar Enviar en tu correo.</strong> Esta página no transmite ni registra por sí misma la solicitud.</li>
              <li>El equipo autorizado deberá confirmar la recepción y verificar tu identidad mediante un procedimiento proporcional. El teléfono sin SMS y un correo escrito sin verificar no prueban por sí solos la titularidad.</li>
              <li>Tras la verificación, los responsables gestionarán la eliminación en los sistemas aplicables o comunicarán cualquier conservación legal justificada y el resultado por un canal verificado.</li>
            </ol>
          </ParagraphSection>
          <div className="b3-legal-warning"><LockKeyhole size={20} aria-hidden="true"/><p>Desinstalar la aplicación o borrar sus datos locales <strong>no</strong> elimina necesariamente tu cuenta Google/Firebase ni la información conservada en servidores. No adjuntes contraseñas, códigos OTP, documentos completos ni fotografías bancarias.</p></div>
          <SiteLink to="/privacidad" className="b3-legal-inline-link">Leer la política de privacidad <ArrowRight size={16}/></SiteLink>
        </div>
        <div className="b3-legal-form-panel">
          <div className="b3-legal-form-heading"><ClipboardList size={25} aria-hidden="true"/><div><h2>Inicia tu solicitud</h2><p>Sin iniciar sesión ni instalar la aplicación.</p></div></div>
          <form className="b3-legal-form" onSubmit={submit} noValidate>
            <label htmlFor="b3-req-kind">Tipo de solicitud <span aria-hidden="true">*</span></label>
            <select id="b3-req-kind" value={form.kind} onChange={e=>update('kind',e.target.value as RequestKind)} required>
              <option>Eliminar mi cuenta y los datos personales asociados</option>
              <option>Solicitar eliminación de datos sin tener una cuenta</option>
              <option>Consultar sobre mis datos personales</option>
            </select>
            <label htmlFor="b3-req-account">Cómo accedías a Pollos B3 <span aria-hidden="true">*</span></label>
            <select id="b3-req-account" value={form.account} onChange={e=>update('account',e.target.value as AccountKind)} required>
              <option>Cuenta Google</option><option>Número de teléfono</option><option>Invitado</option><option>No recuerdo</option>
            </select>
            <label htmlFor="b3-req-name">Nombres y apellidos <small>(opcional)</small></label>
            <input id="b3-req-name" type="text" maxLength={120} autoComplete="name" value={form.name} onChange={e=>update('name',e.target.value)} placeholder="Como figura en tu solicitud"/>
            <label htmlFor="b3-req-email">Correo de contacto <span aria-hidden="true">*</span></label>
            <input id="b3-req-email" type="email" inputMode="email" autoComplete="email" maxLength={254} required value={form.email} onChange={e=>update('email',e.target.value)} placeholder="correo@ejemplo.com"/>
            <label htmlFor="b3-req-phone">Teléfono asociado <small>(opcional)</small></label>
            <input id="b3-req-phone" type="tel" autoComplete="tel" maxLength={22} value={form.phone} onChange={e=>update('phone',e.target.value)} placeholder="+51 9XX XXX XXX"/>
            <label htmlFor="b3-req-notes">Observaciones <small>(opcional; no necesitas justificar tu decisión)</small></label>
            <textarea id="b3-req-notes" maxLength={600} rows={3} value={form.notes} onChange={e=>update('notes',e.target.value)} placeholder="Puedes indicar alguna información que ayude a identificar tu cuenta o pedido, sin incluir contraseñas."/>
            <label className="b3-legal-checkbox" htmlFor="b3-req-voluntary">
              <input id="b3-req-voluntary" type="checkbox" checked={form.voluntary} onChange={e=>update('voluntary',e.target.checked)} required/>
              <span>Confirmo que esta solicitud es voluntaria, que he leído el procedimiento y entiendo que requiere verificación de identidad. Esto no implica renunciar a mis derechos.</span>
            </label>
            {error && <p className="b3-legal-error" role="alert">{error}</p>}
            <button type="submit" className="b3-legal-submit"><Mail size={19} aria-hidden="true"/> Enviar solicitud <ArrowRight size={17} aria-hidden="true"/></button>
            <p className="b3-legal-form-note">Este botón abre un correo prellenado. La solicitud <strong>solo se envía cuando confirmas el envío en tu correo</strong>. No se registran datos ni se genera un número de expediente desde esta página.</p>
          </form>
          {handoff && <div className="b3-legal-handoff" role="status"><CheckCircle2 size={20} aria-hidden="true"/><div><strong>Correo preparado; envío pendiente de tu confirmación</strong><p>Revisa tu aplicación de correo y pulsa «Enviar». Si no se abrió, utiliza el enlace inferior o copia el contenido. No se ha confirmado recepción ni eliminación.</p>
          <a href={href}>Abrir de nuevo el correo</a> <button type="button" onClick={()=>void copy()}>{copyOk?'Contenido copiado':'Copiar contenido'}</button></div></div>}
          <p className="b3-legal-support">También puedes escribir directamente a <a href={'mailto:' + SUPPORT}>{SUPPORT}</a> con el asunto «Pollos B3 — eliminación de cuenta». Se requiere confirmar que el buzón es atendido por personal autorizado.</p>
        </div>
      </div>
      <nav className="b3-legal-next" aria-label="Más información"><SiteLink to="/privacidad">Política de privacidad</SiteLink><SiteLink to="/carta">Volver a la Carta</SiteLink></nav>
    </div>
  </div>;
}

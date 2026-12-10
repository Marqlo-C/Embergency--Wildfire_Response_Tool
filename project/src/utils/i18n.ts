import { useEffect, useState } from 'react';

/**
 * Lightweight English/Spanish support. Strings stay in English in the code and
 * are looked up here, so an untranslated string simply shows in English.
 * Server-written sentences (NWS alert text, fire names) stay as published.
 */
export type Lang = 'en' | 'es';
const KEY = 'embergency:lang';
const EVENT = 'embergency:lang-changed';

const ES: Record<string, string> = {
  // Header and search
  'Search an address or city': 'Busca una dirección o ciudad',
  Scan: 'Buscar',
  'Auto-Watch': 'Vigilancia',
  Watching: 'Vigilando',
  Silence: 'Silenciar',
  'ALARM TRIGGERED:': 'ALARMA ACTIVADA:',
  'Act Now': 'Actúa ya',
  'Towers & Care': 'Antenas y salud',
  'Smoke & Air': 'Humo y aire',
  'Zoom in': 'Acercar',
  'Fit all': 'Ver todo',
  Layers: 'Capas',
  'Large text': 'Texto grande',
  // Act Now
  'Send SOS with GPS': 'SOS con GPS',
  'Evacuation route': 'Ruta de evacuación',
  'Nearest ER': 'Urgencias más cercanas',
  'Nearest hospital': 'Hospital más cercano',
  'Tell family': 'Avisar a familia',
  'Live location': 'Ubicación en vivo',
  'Send pin': 'Enviar ubicación',
  Copied: 'Copiado',
  Read: 'Leer',
  Stop: 'Parar',
  Plan: 'Plan',
  Offline: 'Sin señal',
  'Saving…': 'Guardando…',
  Brief: 'Resumen',
  'Pre-Blackout Comms Checklist': 'Lista antes de perder señal',
  ready: 'listo',
  'Text GPS pin to an out-of-area contact': 'Envía tu ubicación a un contacto fuera del área',
  'Save offline escape brief before signal drops': 'Guarda el resumen sin conexión antes de perder señal',
  'Enable Low Power Mode & Wi-Fi Calling': 'Activa ahorro de batería y llamadas por Wi-Fi',
  'Prep Satellite SOS or NOAA Radio (162.400–162.550 MHz)': 'Prepara SOS satelital o radio NOAA (162.400–162.550 MHz)',
  'Park facing outward & confirm official evacuation zone': 'Estaciona mirando a la salida y confirma tu zona de evacuación',
  'In Google Maps, tap your': 'En Google Maps, toca tu',
  'blue dot': 'punto azul',
  'then': 'luego',
  'and pick': 'y elige',
  'Until you turn this off.': 'Hasta que lo desactives.',
  'Share location': 'Compartir ubicación',
  More: 'Más',
  Location: 'Ubicación',
  'One-time map link': 'Enlace de mapa único',
  'Household plan': 'Plan del hogar',
  'Contacts, meeting spot': 'Contactos y punto de encuentro',
  'Not set up yet': 'Sin configurar',
  'Read aloud': 'Leer en voz alta',
  'Stop reading': 'Dejar de leer',
  'Download brief': 'Descargar resumen',
  'Save offline': 'Guardar sin señal',
  'Saved for offline': 'Guardado sin señal',
  // Plan
  'Your household plan': 'Plan de tu hogar',
  'Who to text': 'A quién avisar',
  'Choose from contacts': 'Elegir de contactos',
  'Import contact card': 'Importar contacto',
  'Type one in (an out-of-area contact is best)': 'Escribir uno (mejor alguien fuera del área)',
  Name: 'Nombre',
  Phone: 'Teléfono',
  'Meeting spot': 'Punto de encuentro',
  Pets: 'Mascotas',
  'Medications and must-grab items': 'Medicinas y cosas imprescindibles',
  Notes: 'Notas',
  Cancel: 'Cancelar',
  'Save plan': 'Guardar plan',
  // Alerts popover
  'Alerts when closed': 'Alertas con la app cerrada',
  'Checks every 10 minutes and notifies you when a fire gets close or an evacuation alert is issued.':
    'Revisa cada 10 minutos y te avisa si un incendio se acerca o hay una alerta de evacuación.',
  // Smoke & Air
  'Next 48 hours': 'Próximas 48 horas',
  'NWS forecast': 'Pronóstico NWS',
  Windiest: 'Más viento',
  gusts: 'ráfagas',
  humidity: 'humedad',
  Gusts: 'Ráfagas',
  'Gusty or dry': 'Ventoso o seco',
  'Red-flag': 'Bandera roja',
  Humidity: 'Humedad',
  Now: 'Ahora',
  'Growth trend · NASA VIIRS': 'Tendencia · NASA VIIRS',
  'Wildfire Details': 'Detalles del incendio',
  'Fire Weather': 'Clima de incendio',
  // Compass
  North: 'norte', Northeast: 'noreste', East: 'este', Southeast: 'sureste',
  South: 'sur', Southwest: 'suroeste', West: 'oeste', Northwest: 'noroeste',
  Head: 'Ve hacia el',
  // Alarm reasons (alarmTriggers.ts)
  'Leave now.': 'Sal ahora.',
  'Be ready to go.': 'Prepárate para salir.',
  'Pack and plan your exit.': 'Empaca y planea tu salida.',
  'Get ready to evacuate.': 'Prepárate para evacuar.',
  'Send texts now.': 'Envía mensajes ahora.',
};

export function getLang(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'en' || saved === 'es') return saved;
  } catch {
    /* ignore */
  }
  return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('es') ? 'es' : 'en';
}

export function setLang(lang: Lang): void {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* ignore */
  }
  document.documentElement.lang = lang;
  window.dispatchEvent(new Event(EVENT));
}

/** Translate outside React (messages, alarm reasons). */
export function tr(text: string, lang: Lang = getLang()): string {
  return lang === 'es' ? ES[text] ?? text : text;
}

/** React hook: returns t() and re-renders when the language changes. */
export function useT() {
  const [lang, setState] = useState<Lang>(getLang);
  useEffect(() => {
    const on = () => setState(getLang());
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return { lang, t: (text: string) => tr(text, lang) };
}

// ---------------------------------------------------------------------------
// Large text: scales the whole app (all sizes, including fixed pixel ones).
// ---------------------------------------------------------------------------
const TEXT_KEY = 'embergency:large-text';
export function getLargeText(): boolean {
  try {
    return localStorage.getItem(TEXT_KEY) === '1';
  } catch {
    return false;
  }
}
export function applyLargeText(on: boolean): void {
  try {
    localStorage.setItem(TEXT_KEY, on ? '1' : '0');
  } catch {
    /* ignore */
  }
  document.documentElement.classList.toggle('large-text', on);
}

// Spanish versions of the sentences the lookup API writes itself (comms status,
// threat summaries, notes). Applied to the JSON response when ?lang=es.
// Text from outside sources (NWS alerts, fire and place names) is left as-is.

const n = (count, one, many) => (Number(count) === 1 ? one : many);

const RULES = [
  // Comms status
  [/^Cell Signal: Normal$/, () => 'Señal celular: normal'],
  [/^No tower data here$/, () => 'Sin datos de antenas aquí'],
  [/^High Cell Outage Risk$/, () => 'Alto riesgo de perder señal'],
  [/^Moderate Outage Risk$/, () => 'Riesgo moderado de perder señal'],
  [/^(\d+) of (\d+) cell towers in fire zone$/, (m) => `${m[1]} de ${m[2]} antenas en la zona del incendio`],
  [/^(\d+) of (\d+) towers in caution zone$/, (m) => `${m[1]} de ${m[2]} antenas en zona de precaución`],
  [/^All (\d+) nearby cell towers are outside wildfire danger\.$/, (m) => `Las ${m[1]} antenas cercanas están fuera de peligro.`],
  [/^All (\d+) nearby cell towers are outside immediate fire range\.$/, (m) => `Las ${m[1]} antenas cercanas están fuera del alcance del incendio.`],
  [/^No active wildfires within 150 miles of (.+)\.$/, (m) => `No hay incendios activos a menos de 150 millas de ${m[1]}.`],
  [/^We could not find registered cell towers near this location.*$/, () => 'No encontramos antenas registradas cerca, así que no podemos evaluar el riesgo de señal. Avisa a tus contactos pronto.'],
  [/^(\d+) nearby cell (?:tower is|towers are) within 6 miles of the fire\. Send texts now before towers lose power or overload\.$/,
    (m) => `${m[1]} ${n(m[1], 'antena cercana está', 'antenas cercanas están')} a menos de 6 millas del incendio. Envía mensajes ahora, antes de que se queden sin energía o se saturen.`],
  [/^Fire is ([\d.]+) miles away under severe wind\. Expect precautionary power shutoffs or heavy network congestion\.$/,
    (m) => `El incendio está a ${m[1]} millas con viento fuerte. Espera cortes preventivos de luz o redes saturadas.`],
  [/^Nearby towers within 14 miles may face smoke interference or precautionary power shutoffs \(PSPS\)\.$/,
    () => 'Las antenas a menos de 14 millas pueden sufrir interferencia por humo o cortes preventivos de luz (PSPS).'],
  [/^Regional cell towers are outside immediate fire range\.$/, () => 'Las antenas de la región están fuera del alcance del incendio.'],
  // Comms notes
  [/^(\d+) registered cell (?:tower is|towers are) within 6 miles of the fire perimeter\. Send SMS check-ins now before coverage drops\.$/,
    (m) => `${m[1]} ${n(m[1], 'antena registrada está', 'antenas registradas están')} a menos de 6 millas del perímetro. Envía mensajes ahora, antes de perder cobertura.`],
  [/^(\d+) registered cell (?:tower is|towers are) within the 14-mile smoke & power-shutoff corridor\.$/,
    (m) => `${m[1]} ${n(m[1], 'antena registrada está', 'antenas registradas están')} dentro del corredor de humo y cortes de luz de 14 millas.`],
  [/^Nearby registered cell towers are outside immediate thermal range; continue monitoring wind shifts\.$/,
    () => 'Las antenas cercanas están fuera del alcance del calor; sigue pendiente de los cambios de viento.'],
  [/^(\d+) registered cell towers operating normally near (.+)\.$/, (m) => `${m[1]} antenas registradas funcionan con normalidad cerca de ${m[2]}.`],
  [/^All regional cellular corridors are operating normally with no active wildfire proximity\.$/,
    () => 'La red celular de la región funciona con normalidad y no hay incendios activos cerca.'],
  // Threat
  [/^CLEAR$/, () => 'DESPEJADO'],
  [/^CRITICAL$/, () => 'CRÍTICO'],
  [/^ELEVATED$/, () => 'ELEVADO'],
  [/^WATCH$/, () => 'VIGILANCIA'],
  [/^No active wildfires detected within 150 miles of this city\.$/, () => 'No se detectan incendios activos a menos de 150 millas.'],
  [/^Immediate wildfire proximity and severe fire-weather conditions.*$/, () => 'Incendio muy cercano y clima extremo que amenazan las comunicaciones locales.'],
  [/^Active wildfire within regional corridor\..*$/, () => 'Incendio activo en la región. Vigila los cortes de luz y la red celular.'],
  [/^Distant wildfire activity detected\..*$/, () => 'Incendio lejano detectado. Las comunicaciones siguen estables; mantente atento.'],
  // Notices
  [/^Live wildfire feeds are temporarily unreachable\..*$/, () => 'Las fuentes de incendios no responden por ahora. Mostrando solo el clima en vivo.'],
];

const SKIP_KEYS = new Set(['name', 'headline', 'event', 'instruction', 'sender', 'address', 'corridorAddress', 'description']);

function translate(text) {
  for (const [re, fn] of RULES) {
    const m = re.exec(text);
    if (m) return fn(m);
  }
  return text;
}

/** Deep-copies the payload, translating known server sentences to Spanish. */
function localizeEs(value, key = '') {
  if (typeof value === 'string') return SKIP_KEYS.has(key) ? value : translate(value);
  if (Array.isArray(value)) return value.map((v) => localizeEs(v, key));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = localizeEs(v, k);
    return out;
  }
  return value;
}

module.exports = { localizeEs };

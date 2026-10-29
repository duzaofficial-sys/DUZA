import { LAUNCH_LOCATIONS, isLaunchOpen } from './launch'
const STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River',
  'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano',
  'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo',
  'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara'
]

// To add a university: put one line in the right state: ['Full name', 'SHORT NAME or empty', 'Town']
const UNIS = {
  Abia: [
    ['Abia State University', 'ABSU', 'Uturu'],
    ['Michael Okpara University of Agriculture, Umudike', 'MOUAU', 'Umudike'],
    ['Clifford University', 'CLIFFORD', 'Owerrinta'],
    ['Gregory University', 'GUU', 'Uturu'],
    ['Rhema University', '', 'Aba']
  ],
  Adamawa: [
    ['Adamawa State University', 'ADSU', 'Mubi'],
    ['Federal University of Agriculture, Mubi', 'FUAMB', 'Mubi'],
    ['Modibbo Adama University, Yola', 'MAU', 'Yola'],
    ['American University of Nigeria', 'AUN', 'Yola']
  ],
  'Akwa Ibom': [
    ['Akwa Ibom State University', 'AKSU', 'Uyo'],
    ['Federal University of Technology Ikot Abasi', 'FUTIA', 'Ikot Abasi'],
    ['University of Uyo', 'UNIUYO', 'Uyo'],
    ['Obong University', '', 'Obong Ntak'],
    ['Ritman University', '', 'Ikot Ekpene']
  ],
  Anambra: [
    ['Chukwuemeka Odumegwu Ojukwu University', 'COOU', 'Uli'],
    ['Nnamdi Azikiwe University', 'UNIZIK', 'Awka'],
    ['Paul University', '', 'Awka'],
    ['Legacy University Okija', '', 'Okija']
  ],
  Bauchi: [
    ['Abubakar Tafawa Balewa University', 'ATBU', 'Bauchi'],
    ['Bauchi State University', 'BASUG', 'Gadau'],
    ['Federal University of Health Sciences, Azare', 'FUHSA', 'Azare']
  ],
  Bayelsa: [
    ['Bayelsa Medical University', 'BMU', 'Yenagoa'],
    ['Federal University Otuoke', 'FUO', 'Otuoke'],
    ['Niger Delta University', 'NDU', 'Amassoma']
  ],
  Benue: [
    ['Joseph Sarwuan Tarka University', 'JOSTUM', 'Makurdi'],
    ['Benue State University', 'BSU', 'Makurdi'],
    ['University of Mkar', '', 'Mkar']
  ],
  Borno: [
    ['Borno State University', 'BOSU', 'Maiduguri'],
    ['University of Maiduguri', 'UNIMAID', 'Maiduguri'],
    ['Nigerian Army University, Biu', 'NAUB', 'Biu'],
    ['Al-Ansar University Maiduguri', 'AUM', 'Maiduguri']
  ],
  'Cross River': [
    ['University of Calabar', 'UNICAL', 'Calabar'],
    ['University of Cross River State', 'UNICROSS', 'Calabar'],
    ['Arthur Jarvis University', 'AJU', 'Akpabuyo']
  ],
  Delta: [
    ['Admiralty University Ibusa', 'ADUN', 'Ibusa'],
    ['Federal University of Petroleum Resources Effurun', 'FUPRE', 'Effurun'],
    ['Nigerian Maritime University', 'NMU', 'Okerenkoko'],
    ['Delta State University, Abraka', 'DELSU', 'Abraka'],
    ['Delta State University of Science and Technology', '', 'Ozoro'],
    ['Dennis Osadebay University', 'DOU', 'Asaba'],
    ['University of Delta', 'UNIDEL', 'Agbor'],
    ['Edwin Clark University', 'ECU', 'Kiagbodo'],
    ['Michael and Cecilia Ibru University', 'MCIU', 'Agbara-Otor'],
    ['Novena University', '', 'Ogume'],
    ['Western Delta University', 'WDU', 'Oghara']
  ],
  Ebonyi: [
    ['Alex Ekwueme Federal University Ndufu Alike Ikwo', 'AE-FUNAI', 'Ikwo'],
    ['Ebonyi State University', 'EBSU', 'Abakaliki'],
    ['Evangel University, Akaeze', 'EUA', 'Akaeze']
  ],
  Edo: [
    ['University of Benin', 'UNIBEN', 'Benin City'],
    ['Ambrose Alli University', 'AAU', 'Ekpoma'],
    ['Edo State University, Uzairue', 'EDSU', 'Iyamho'],
    ['Benson Idahosa University', 'BIU', 'Benin City'],
    ['Igbinedion University', 'IUO', 'Okada'],
    ['Mudiame University', '', 'Irrua'],
    ['Samuel Adegboyega University', 'SAU', 'Ogwa']
  ],
  Ekiti: [
    ['Federal University Oye-Ekiti', 'FUOYE', 'Oye-Ekiti'],
    ['Ekiti State University', 'EKSU', 'Ado Ekiti'],
    ['Afe Babalola University', 'ABUAD', 'Ado-Ekiti']
  ],
  Enugu: [
    ['University of Nigeria, Nsukka', 'UNN', 'Nsukka'],
    ['Enugu State University of Science and Technology', 'ESUT', 'Enugu'],
    ['Caritas University', '', 'Enugu'],
    ['Coal City University', 'CCU', 'Enugu'],
    ['Godfrey Okoye University', 'GOU', 'Enugu'],
    ['Peaceland University', 'PUE', 'Enugu'],
    ['Renaissance University', '', 'Ugbawka']
  ],
  FCT: [
    ['African Aviation and Aerospace University', 'AAAU', 'Abuja'],
    ['University of Abuja', 'UNIABUJA', 'Gwagwalada'],
    ['African University of Science and Technology', 'AUST', 'Abuja'],
    ['Baze University', 'BAZE', 'Abuja'],
    ['Nile University of Nigeria', 'NUN', 'Abuja'],
    ['Veritas University, Abuja', 'VUNA', 'Bwari']
  ],
  Gombe: [
    ['Federal University Kashere', 'FUK', 'Kashere'],
    ['Gombe State University', 'GSU', 'Gombe'],
    ['Gombe State University of Science and Technology', 'GSUST', 'Kumo']
  ],
  Imo: [
    ['Alvan Ikoku Federal University of Education', 'AIFUE', 'Owerri'],
    ['Federal University of Technology Owerri', 'FUTO', 'Owerri'],
    ['Imo State University', 'IMSU', 'Owerri'],
    ['Kingsley Ozumba Mbadiwe University', 'KOMU', 'Ideato'],
    ['Hezekiah University', '', 'Umudi']
  ],
  Jigawa: [
    ['Federal University Dutse', 'FUD', 'Dutse'],
    ['Sule Lamido University', 'SLU', 'Kafin-Hausa'],
    ['Khadija University', 'KUM', 'Majia']
  ],
  Kaduna: [
    ['Ahmadu Bello University', 'ABU', 'Zaria'],
    ['Air Force Institute of Technology', 'AFIT', 'Kaduna'],
    ['Federal University of Applied Sciences Kachia', 'FUASK', 'Kachia'],
    ['Federal University of Education, Zaria', 'FUEZ', 'Zaria'],
    ['Nigerian Defence Academy', 'NDA', 'Kaduna'],
    ['Kaduna State University', 'KASU', 'Kaduna'],
    ['Greenfield University', 'GFU', 'Kaduna']
  ],
  Kano: [
    ['Bayero University', 'BUK', 'Kano'],
    ['Nigeria Police Academy, Wudil', 'POLAC', 'Wudil'],
    ['Yusuf Maitama Sule Federal University of Education, Kano', 'YMSFUEK', 'Kano'],
    ['Aliko Dangote University of Science and Technology', 'ADUSTECH', 'Wudil'],
    ['Yusuf Maitama Sule University Kano', 'YUMSUK', 'Kano'],
    ['Skyline University', 'SUN', 'Kano']
  ],
  Katsina: [
    ['Federal University Dutsin-Ma', 'FUDM', 'Dutsin-Ma'],
    ['Federal University of Transportation, Daura', 'FUTD', 'Daura'],
    ["Umaru Musa Yar'adua University", 'UMYU', 'Katsina'],
    ['Al-Qalam University', 'AUK', 'Katsina']
  ],
  Kebbi: [
    ['Federal University Birnin Kebbi', 'FUBK', 'Birnin Kebbi'],
    ['Federal University of Agriculture, Zuru', 'FUAZ', 'Zuru'],
    ['Kebbi State University of Science and Technology', 'KSUSTA', 'Aliero']
  ],
  Kogi: [
    ['Federal University Lokoja', 'FUL', 'Lokoja'],
    ['Prince Abubakar Audu University', 'PAAU', 'Anyigba'],
    ['Salem University', '', 'Lokoja']
  ],
  Kwara: [
    ['University of Ilorin', 'UNILORIN', 'Ilorin'],
    ['Kwara State University', 'KWASU', 'Malete'],
    ['Ahman Pategi University', 'APU', 'Pategi'],
    ['Al-Hikmah University', 'AHU', 'Ilorin'],
    ['Landmark University', 'LU', 'Omu-Aran'],
    ['Summit University', '', 'Offa']
  ],
  Lagos: [
    ['National Open University of Nigeria', 'NOUN', 'Victoria Island'],
    ['University of Lagos', 'UNILAG', 'Akoka'],
    ['Lagos State University', 'LASU', 'Ojo'],
    ['Lagos State University of Education', 'LASUED', 'Ijanikin'],
    ['Lagos State University of Science and Technology', 'LASUSTECH', 'Ikorodu'],
    ['Anchor University', '', 'Ayobo'],
    ['Caleb University', 'CALEB', 'Ikorodu'],
    ['CETEP City University', '', 'Yaba'],
    ['Nigerian University of Technology and Management', 'NUTM', 'Apapa'],
    ['Pan-Atlantic University', 'PAU', 'Lekki'],
    ['James Hope University, Lagos', 'JHU', 'Lekki']
  ],
  Nasarawa: [
    ['Federal University Lafia', 'FULAFIA', 'Lafia'],
    ['Nasarawa State University', 'NSUK', 'Keffi'],
    ['Ave Maria University', 'AMU', 'Piyanko'],
    ['Bingham University', 'BHU', 'Karu'],
    ['Mewar International University', '', 'Masaka']
  ],
  Niger: [
    ['Federal University of Technology Minna', 'FUTMINNA', 'Minna'],
    ['Abdulkadir Kure University', 'AKUM', 'Minna'],
    ['Ibrahim Badamasi Babangida University', 'IBBUL', 'Lapai']
  ],
  Ogun: [
    ['Federal University of Agriculture, Abeokuta', 'FUNAAB', 'Abeokuta'],
    ['Tai Solarin Federal University of Education', 'TASFUED', 'Ijebu-Ode'],
    ['Olabisi Onabanjo University', 'OOU', 'Ago-Iwoye'],
    ['Babcock University', 'BABCOCK', 'Ilishan-Remo'],
    ['Bells University of Technology', 'BELLS', 'Ota'],
    ['Chrisland University', 'CHRISLAND', 'Abeokuta'],
    ['Christopher University', '', 'Mowe'],
    ['Covenant University', 'CU', 'Ota'],
    ['Crawford University', '', 'Igbesa'],
    ['Crescent University', '', 'Abeokuta'],
    ['Hallmark University', '', 'Ijebu-Itele'],
    ['McPherson University', 'MCU', 'Seriki-Setayo'],
    ['Mountain Top University', 'MTU', 'Makogi Oba']
  ],
  Ondo: [
    ['Adeyemi Federal University of Education', 'AFUED', 'Ondo'],
    ['Federal University of Technology Akure', 'FUTA', 'Akure'],
    ['Adekunle Ajasin University', 'AAUA', 'Akungba-Akoko'],
    ['Olusegun Agagu University of Science and Technology', 'OAUSTECH', 'Okitipupa'],
    ['Achievers University', 'ACHIEVERS', 'Owo'],
    ['Elizade University', 'EU', 'Ilara-Mokin'],
    ['Sam Maris University', 'SMU', 'Supare'],
    ['Wesley University', 'WUO', 'Ondo']
  ],
  Osun: [
    ['Obafemi Awolowo University', 'OAU', 'Ile Ife'],
    ['Osun State University', 'UNIOSUN', 'Osogbo'],
    ['Adeleke University', 'AUE', 'Ede'],
    ['Bowen University', 'BOWEN', 'Iwo'],
    ['Fountain University', 'FOUNTAIN', 'Osogbo'],
    ['Joseph Ayo Babalola University', 'JABU', 'Ikeji-Arakeji'],
    ['Kings University', 'KINGS', 'Odeomu'],
    ['Oduduwa University', 'OUI', 'Ipetumodu'],
    ["Redeemer's University Nigeria", 'RUN', 'Ede'],
    ['Westland University', 'WUI', 'Iwo']
  ],
  Oyo: [
    ['University of Ibadan', 'UI', 'Ibadan'],
    ['Abiola Ajimobi Technical University', 'TECH-U', 'Ibadan'],
    ['Emmanuel Alayande University of Education', 'EAUED', 'Oyo'],
    ['Ladoke Akintola University of Technology', 'LAUTECH', 'Ogbomoso'],
    ['Ajayi Crowther University', 'ACU', 'Oyo'],
    ['Dominican University Ibadan', 'DUI', 'Ibadan'],
    ['Koladaisi University', 'KOLADAISI', 'Ibadan'],
    ['Lead City University', 'LCU', 'Ibadan'],
    ['Precious Cornerstone University', 'PCU', 'Ibadan']
  ],
  Plateau: [
    ['Federal University of Education, Pankshin', 'FUEP', 'Pankshin'],
    ['University of Jos', 'UNIJOS', 'Jos'],
    ['Plateau State University', 'PLASU', 'Bokkos']
  ],
  Rivers: [
    ['University of Port Harcourt', 'UNIPORT', 'Port Harcourt'],
    ['Ignatius Ajuru University of Education', 'IAUE', 'Port Harcourt'],
    ['Rivers State University', 'RSU', 'Port Harcourt'],
    ['Madonna University', '', 'Elele'],
    ['PAMO University of Medical Sciences', '', 'Port Harcourt']
  ],
  Sokoto: [
    ['Usmanu Danfodiyo University', 'UDUS', 'Sokoto'],
    ['Sokoto State University', 'SSU', 'Sokoto']
  ],
  Taraba: [
    ['Federal University Wukari', 'FUWUKARI', 'Wukari'],
    ['Taraba State University', 'TSU', 'Jalingo'],
    ['Kwararafa University', '', 'Wukari']
  ],
  Yobe: [
    ['Federal University Gashua', 'FUGASHUA', 'Gashua'],
    ['Yobe State University', 'YSU', 'Damaturu']
  ],
  Zamfara: [
    ['Federal University Gusau', 'FUGUS', 'Gusau'],
    ['Zamfara State University', 'ZAMSU', 'Talata Mafara']
  ]
}

const stateEntries = STATES.map((s) => ({
  name: s === 'FCT' ? 'Federal Capital Territory (FCT)' : s + ' State',
  shortName: 'STATE-' + s.toUpperCase().replace(/\s+/g, '-'),
  alias: s === 'FCT' ? 'Abuja' : '',
  type: 'state',
  town: '',
  state: s
}))

const used = new Set(stateEntries.map((e) => e.shortName))
const campusEntries = []
for (const s of STATES) {
  for (const [name, alias, town] of UNIS[s] || []) {
    let key = alias || name.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 24)
    if (used.has(key)) key = key + '-' + s.replace(/\s+/g, '').toUpperCase()
    used.add(key)
    campusEntries.push({ name, shortName: key, alias, type: 'campus', town, state: s })
  }
}

export const locations = [...stateEntries, ...campusEntries]

const byName = new Map(locations.map((l) => [l.name, l]))

export function findLocation(name) {
  return byName.get(name) || null
}

export function stateEntryOf(loc) {
  if (!loc) return null
  return locations.find((l) => l.type === 'state' && l.state === loc.state) || null
}

export function locationLabel(loc) {
  if (loc.type === 'campus' && loc.alias) return loc.name + ' (' + loc.alias + ')'
  return loc.name
}

export function searchLocations(query, limit = 60) {
  const q = (query || '').trim().toLowerCase()
  const match = (l) => [l.name, l.alias, l.town, l.state].join(' ').toLowerCase().includes(q)

  // While DUZA is open in only some places, show just those places
  if (LAUNCH_LOCATIONS.length > 0) {
    const open = locations.filter((l) => l.type === 'campus' && isLaunchOpen(l.name) && (!q || match(l)))
    return { states: [], campuses: open }
  }

  const states = locations.filter((l) => l.type === 'state' && (!q || match(l)))
  const campuses = q ? locations.filter((l) => l.type === 'campus' && match(l)).slice(0, limit) : []
  return { states, campuses }
}

export function locationMatches(selected, vendorLocations, servesAll) {
  if (!selected || servesAll) return true
  const sel = byName.get(selected)
  for (const v of vendorLocations) {
    if (!v) continue
    if (v === selected) return true
    const other = byName.get(v)
    if (sel && other && sel.state === other.state && (sel.type === 'state' || other.type === 'state')) return true
  }
  return false
}
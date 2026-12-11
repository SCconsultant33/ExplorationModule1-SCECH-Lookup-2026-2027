const PROGRAM = Object.freeze({
  attendanceRange: "'Master'!A:Y",
  moduleCount: 15,
  title: 'School Counselor Update Exploration Modules',
  term: 'Semester 1 2026-2027 SCECH Program',
  timeZone: 'America/New_York',
  registrationDeadline: '2026-12-18',
  registrationClosesAt: '2026-12-19T00:00:00-05:00',
  registrationDateLabel: 'Friday, December 18, 2026',
  processingWindow: 'early January 2027',
  picHelpUrl: 'https://mdoe.state.mi.us/moecs/publiccredentialsearch.aspx',
  lookupEmail: 'sean.dougherty@oakland.k12.mi.us',
  registrationEmail: 'EMRegistration@oakland.k12.mi.us',
});

const CREDIT_TYPES = ['college', 'career', 'military'];
const MODULE_CREDIT = 0.5;
const PIC_PATTERN = /^[0-9]{1,12}$/;

function doGet() {
  const page = HtmlService.createTemplateFromFile('Index');
  page.program = { ...PROGRAM, registrationUrl: registrationUrl_() };
  page.closesAt = Date.parse(PROGRAM.registrationClosesAt);
  page.registrationStatus = registrationStatus_(new Date());
  return page.evaluate()
    .setTitle('Exploration Modules SCECH Lookup | Oakland Schools')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function lookupScechs(picInput) {
  const pic = typeof picInput === 'string' ? picInput.trim() : '';
  if (!PIC_PATTERN.test(pic)) return { status: 'invalid' };

  try {
    return findParticipant_(readAttendance_(), pic);
  } catch (error) {
    console.error('SCECH lookup failed. ' + error.message);
    return { status: 'unavailable' };
  }
}

// Run in the Apps Script editor to authorize read access and verify the setup.
function verifyLookupSetup_() {
  registrationUrl_();
  const [headers] = readAttendance_();
  const { modules } = attendanceColumns_(headers);
  console.info('Lookup setup verified. Master has ' + modules.length + ' module columns.');
}

function readAttendance_() {
  const spreadsheetId = requiredScriptProperty_('MASTER_SPREADSHEET_ID');
  if (typeof Sheets === 'undefined') {
    throw new Error('Add the Google Sheets API under Services with the identifier Sheets.');
  }
  const { values = [] } = Sheets.Spreadsheets.Values.get(
    spreadsheetId,
    PROGRAM.attendanceRange,
    { valueRenderOption: 'UNFORMATTED_VALUE' },
  );
  return values;
}

function attendanceColumns_(headers) {
  if (!headers?.length) throw new Error('The Master tab has no attendance headers.');

  const normalized = headers.map(value => String(value ?? '').trim().toLowerCase());
  const named = name => {
    const index = normalized.indexOf(name.toLowerCase());
    if (index === -1 || index !== normalized.lastIndexOf(name.toLowerCase())) {
      throw new Error('The Master tab must have one ' + name + ' column.');
    }
    return index;
  };

  const modules = [];
  const moduleHeader = /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+\((career|college|military)\)$/;
  for (const [column, header] of normalized.entries()) {
    const match = header.match(moduleHeader);
    if (!match) continue;

    const [, month, day, year, type] = match;
    const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
    const isoDate = date.toISOString().slice(0, 10);
    if (isoDate !== year + '-' + month.padStart(2, '0') + '-' + day.padStart(2, '0')) {
      throw new Error('A module header has an invalid date.');
    }
    modules.push({ column, date: isoDate, type });
  }

  const uniqueDates = new Set(modules.map(module => module.date));
  if (modules.length !== PROGRAM.moduleCount || uniqueDates.size !== modules.length) {
    throw new Error('The Master tab must have ' + PROGRAM.moduleCount + ' uniquely dated module columns.');
  }
  modules.sort((first, second) => first.date.localeCompare(second.date));

  return { participantKey: named('Email'), pic: named('PIC'), initials: named('Initials'), modules };
}

function findParticipant_(values, pic) {
  const [headers, ...rows] = values;
  const columns = attendanceColumns_(headers);
  let match;
  for (const row of rows) {
    if (String(row[columns.pic] ?? '').trim() !== pic) continue;

    const key = String(row[columns.participantKey] ?? '').trim().toLowerCase();
    const initials = String(row[columns.initials] ?? '').trim();
    if (!key || !/^(?:\p{L}\p{M}*\.){2}$/u.test(initials)) return { status: 'noMatch' };

    const participant = projectParticipant_(row, columns.modules, initials);
    if (match && (match.key !== key || JSON.stringify(match.participant) !== JSON.stringify(participant))) {
      return { status: 'noMatch' };
    }
    match = { key, participant };
  }

  return match ? { status: 'found', participant: match.participant } : { status: 'noMatch' };
}

function projectParticipant_(row, moduleColumns, initials) {
  const totals = Object.fromEntries(CREDIT_TYPES.map(type => [type, 0]));
  const modules = moduleColumns.map(({ column, date, type }) => {
    const value = row[column];
    if (value !== true && value !== false && value !== '' && value != null) {
      throw new Error('A module cell must be checked, unchecked, or blank.');
    }
    const completed = value === true;
    const credits = completed ? MODULE_CREDIT : 0;
    totals[type] += credits;
    return { date, type, completed, credits };
  });

  const overall = Object.values(totals).reduce((sum, credits) => sum + credits, 0);
  return { initials, totals, overall, modules };
}

function requiredScriptProperty_(name) {
  const value = PropertiesService.getScriptProperties().getProperty(name)?.trim();
  if (!value) throw new Error('Set the ' + name + ' script property in Project Settings.');
  return value;
}

function registrationUrl_() {
  const url = requiredScriptProperty_('REGISTRATION_URL');
  if (!/^https:\/\/em\.oakland\.k12\.mi\.us\/[^\s]+$/i.test(url)) {
    throw new Error('REGISTRATION_URL must be the HTTPS Oakland Schools Event Management link.');
  }
  return url;
}

function registrationStatus_(now) {
  if (now.getTime() >= Date.parse(PROGRAM.registrationClosesAt)) {
    return { closed: true, message: 'Registration for SCECHs is closed' };
  }

  const today = Utilities.formatDate(now, PROGRAM.timeZone, 'yyyy-MM-dd');
  const daysLeft = (Date.parse(PROGRAM.registrationDeadline) - Date.parse(today)) / 86400000;
  if (daysLeft <= 0) return { closed: false, message: 'Registration closes today' };
  const message = daysLeft === 1 ? '1 day left to register' : daysLeft + ' days left to register';
  return { closed: false, message };
}

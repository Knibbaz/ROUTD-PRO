'use strict';

// A made-up logbook that meets every case the reader has to handle.
const HEADER =
  'Date,"Flight number",From,To,"Dep time","Arr time",Duration,Airline,Aircraft,Registration,' +
  '"Seat number","Seat type","Flight class","Flight reason",Note';

const AMS = 'Amsterdam / Schiphol (AMS/EHAM)';
const EIN = 'Eindhoven / Eindhoven (EIN/EHEH)';
const LHR = 'London / Heathrow (LHR/EGLL)';
const SIN = 'Singapore / Changi (SIN/WSSS)';
const REP = 'Siem Reap / Siem Reap International Airport (REP/VDSR)';
const FRU = 'Bishkek / Manas (FRU/UCFM)';
const KTI = 'Kratie / Kratie Airport (KTI/VDKT)';
const CFU = 'Kerkira / Ioannis Kapodistrias (CFU/LGKR)';

const row = (date, number, from, to, dep, arr, duration, { seat = '', note = '' } = {}) =>
  `${date},${number},"${from}","${to}",${dep},${arr},${duration},"Test Air (TT/TST)","Airbus A320 (A320)",PH-TST,${seat},3,4,1,${note}`;

const CSV = [
  HEADER,
  // Out of order on purpose: the reader sorts by departure.
  row('2019-05-04', 'TT1002', LHR, EIN, '17:00:00', '19:20:00', '01:20:00'),
  row('2019-05-01', 'TT1001', AMS, LHR, '09:00:00', '09:15:00', '01:15:00', { seat: '11C', note: '"Window, ""finally"""' }),
  row('2021-03-01', 'TT2001', AMS, SIN, '12:00:00', '07:30:00', '12:30:00'),
  row('2021-03-10', 'TT2002', SIN, REP, '08:00:00', '09:10:00', '02:10:00'),
  row('2021-03-15', 'TT2003', REP, SIN, '10:00:00', '13:10:00', '02:10:00'),
  row('2021-03-15', 'TT2004', SIN, AMS, '23:00:00', '05:00:00', '13:00:00'),
  row('2022-07-01', 'TT3001', AMS, FRU, '20:00:00', '06:00:00', '06:00:00'),
  row('2023-06-01', 'TT4001', AMS, CFU, '00:00:00', '00:00:00', '02:43:00'),
  row('2023-06-09', 'TT4002', CFU, AMS, '00:00:00', '00:00:00', '02:43:00'),
  row('2026-02-01', 'TT5001', EIN, KTI, '11:00:00', '06:00:00', '13:00:00'),
  row('2018-00-00', 'TT9999', AMS, LHR, '09:00:00', '09:15:00', '01:15:00'),
].join('\r\n');

module.exports = { CSV };

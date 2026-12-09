/* Which emails to read. Same searches as the old Apps Script, as Gmail search strings. */
export const SOURCES = {
  timetable: {
    query: 'list:pgdm28c@greatlakes.edu.in subject:timetable has:attachment newer_than:60d',
    hints: ['timetable', 'time table', 'time-table'],
    fileTypes: /\.xlsx?$/i,
    exclude: []
  },
  mess: {
    query: 'list:pgdm28c@greatlakes.edu.in subject:(mess menu) has:attachment newer_than:30d',
    hints: ['mess', 'menu'],
    fileTypes: /\.pdf$/i,
    exclude: ['jain']            /* only the regular menu */
  }
};

/* How many recent emails of each kind to keep (this week, next week, and a revised one). */
export const KEEP = 3;

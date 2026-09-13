const fs = require('fs');

const content = fs.readFileSync('india (1).csv rayban.csv', 'utf8');

// Parse CSV with standard RFC 4180 handling for quotes and commas
function parseCSV(text) {
  const lines = [];
  let row = [];
  let inQuotes = false;
  let currentToken = '';

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        currentToken += '"';
        i++; // skip escaped quote
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      row.push(currentToken.trim());
      currentToken = '';
    } else if ((char === '\r' || char === '\n') && !inQuotes) {
      if (char === '\r' && nextChar === '\n') i++;
      row.push(currentToken.trim());
      currentToken = '';
      if (row.some(field => field.length > 0)) {
        lines.push(row);
      }
      row = [];
    } else {
      currentToken += char;
    }
  }
  if (currentToken.length > 0 || row.length > 0) {
    row.push(currentToken.trim());
    lines.push(row);
  }
  return lines;
}

const parsed = parseCSV(content);
console.log('Total parsed rows:', parsed.length);
console.log('Header row:', parsed[0]);
console.log('Sample row 1:', parsed[1]);
console.log('Sample row 2:', parsed[2]);
console.log('Sample row 50:', parsed[50]);

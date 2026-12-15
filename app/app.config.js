// Suma a app.json el archivo de Firebase (avisos push de Android), que no se sube al repo.
// En EAS sale de la variable GOOGLE_SERVICES_JSON; en la compu, de app/google-services.json. Sin él, la app funciona sin avisos push.
const { existsSync } = require('node:fs');

module.exports = ({ config }) => {
  const archivo = process.env.GOOGLE_SERVICES_JSON ?? (existsSync('./google-services.json') ? './google-services.json' : undefined);
  return { ...config, android: { ...config.android, ...(archivo && { googleServicesFile: archivo }) } };
};

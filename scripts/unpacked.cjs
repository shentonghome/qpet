'use strict';

// Build an unsigned local preview with the Electron that npm installed.
// Release builds (`npm run dist`) use the normal builder and signing settings.
const path = require('node:path');
const fs = require('node:fs');
const { build, version } = require('../package.json');

module.exports = build;
if (process.platform === 'win32') {
  module.exports = {
    ...build,
    electronDist: path.dirname(require('electron')),
    win: { ...build.win, signAndEditExecutable: false },
    afterPack({ appOutDir, packager }) {
      const { NtExecutable, NtExecutableResource, Resource, Data } = require('resedit');
      const name = packager.appInfo.productFilename;
      const file = path.join(appOutDir, name + '.exe');
      const exe = NtExecutable.from(fs.readFileSync(file));
      const resources = NtExecutableResource.from(exe);
      const { entries } = resources;
      const icon = Data.IconFile.from(fs.readFileSync(path.join(__dirname, '../build/icon.ico')));
      for (const group of Resource.IconGroupEntry.fromEntries(entries)) {
        Resource.IconGroupEntry.replaceIconsForResource(
          entries,
          group.id,
          group.lang,
          icon.icons.map((i) => i.data)
        );
      }
      for (const info of Resource.VersionInfo.fromEntries(entries)) {
        for (const language of info.getAvailableLanguages()) {
          info.setStringValues(language, {
            CompanyName: name,
            FileDescription: name,
            ProductName: name,
            OriginalFilename: name + '.exe',
            InternalName: name
          });
          info.setProductVersion(version, language.lang);
          info.setFileVersion(version, language.lang);
        }
        info.outputToResourceEntries(entries);
      }
      resources.outputResource(exe);
      fs.writeFileSync(file, Buffer.from(exe.generate()));
    }
  };
}

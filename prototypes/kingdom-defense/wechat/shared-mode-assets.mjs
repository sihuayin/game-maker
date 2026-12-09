import {readFile} from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';

// Promote the second mode's existing images into the same shared package used
// by the published mode. A future dual-mode bundle can reuse these exact paths.
export const sharedModeAssetNames = campaign => new Set(Object.values(campaign.assets).map(file=>file.replace(/\.png$/,'')));
export async function readSharedModeAssets(root){
  const scope=vm.createContext({});
  vm.runInContext(await readFile(path.join(root,'citadel/config.js'),'utf8')+';this.campaign=CitadelConfig;',scope);
  return sharedModeAssetNames(scope.campaign);
}

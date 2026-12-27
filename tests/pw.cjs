// Finds Playwright: PLAYWRIGHT_MODULE, then a normal install, then the shared copy on the original Mac.
let found;for(const p of [process.env.PLAYWRIGHT_MODULE,'playwright',require('os').homedir()+'/Code/WebCode/temp_pwa_fork/node_modules/playwright'].filter(Boolean)){try{found=require(p);break;}catch(e){}}
if(!found)throw Error('Playwright not found. Run "npm install" in the project folder.');
module.exports=found;

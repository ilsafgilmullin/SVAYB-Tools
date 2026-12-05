const {defineConfig}=require('@playwright/test');
module.exports=defineConfig({testDir:'./scripts/browser',use:{baseURL:'http://127.0.0.1:8765',trace:'retain-on-failure',screenshot:'only-on-failure'},webServer:{command:'python3 -m http.server 8765 --bind 127.0.0.1',port:8765,reuseExistingServer:false},reporter:[['list'],['html',{open:'never'}]]});

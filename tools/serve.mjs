import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {resolve,extname,sep} from 'node:path'

const root=fileURLToPath(new URL('../',import.meta.url))
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.json':'application/json'}
const server=createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
    const file=resolve(root,'.'+(pathname==='/'?'/index.html':pathname))
    if(!file.startsWith(root)||file.includes(sep+'.')||!Object.hasOwn(types,extname(file)))throw Error()
    const content=await readFile(file)
    res.writeHead(200,{'content-type':types[extname(file)]+'; charset=utf-8','cache-control':'no-cache'}).end(content)
  }catch{
    const html=await readFile(root+'404.html').catch(()=>'404')
    res.writeHead(404,{'content-type':'text/html'}).end(html)
  }
})
server.listen(4403,'127.0.0.1',()=>console.log('http://127.0.0.1:4403/'))

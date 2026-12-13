# Extrait le moteur JavaScript du script d'entraînement (sans la boucle d'entrée)
import sys,json
src=open(sys.argv[1],encoding='utf8').read()
js=src[src.index("JS=r'''")+7:]; js=js[:js.index("\n'''")]
js=js[:js.index('io.createInterface({input:process.stdin')]
js=js.replace('const REGLAGES=__REGLAGES__;','const REGLAGES=globalThis.REGLAGES||{"molotov":"4_cases","prix_roquettes":500};')
open(sys.argv[2],'w',encoding='utf8').write(js+'\nmodule.exports={get rounds(){return rounds},get s(){return s},set s(v){s=v},init,choices,playAction,aiApply,aiLabTick,hand,unit,goods,W,kinds,openShop,prepareRound,om410Choose,om410Shop,OM410_PROFILE,v2Position,deployDefaults,shopBuy,slots,spawn,site,humans,live,alive,enemy,aiCopy,price,accessories,deployZones,inZone,routeDistances,dist,man,key,fresh,check,get known(){return known},get origin(){return origin},setDrill(d){drill=d},setForced(f){forced=f},setOmega(o){omega=o},get history(){return history},setHistory(h){history=h},get plan(){return plan},setPlan(p){plan=p},REGLAGES};\n')

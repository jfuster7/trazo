(()=>{const T=today(),d=n=>addDays(T,n);S.settings.name='Juanjo';
const A={id:'a1',title:'Trabajo',emoji:'💼',ord:1},B={id:'a2',title:'Casa',emoji:'🏠',ord:2};S.areas={a1:A,a2:B};
const P=newProject({id:'p1',title:'Dossier de montaje',emoji:'🏗️',color:2,area:'a1',due:d(8),ord:1,headings:[{id:'h1',title:'Planos'},{id:'h2',title:'Entrega'}]}),P2=newProject({id:'p2',title:'Viaje a Oporto',emoji:'✈️',color:3,ord:2}),P3=newProject({id:'p3',title:'Reformar el despacho',emoji:'🛠️',color:4,area:'a2',due:d(-2),ord:3});S.projects={p1:P,p2:P2,p3:P3};
let i=0;const t=(id,title,x)=>S.tasks[id]=newTask({id,title,ord:++i*10,dord:i*10,...x});S.tasks={};
t('t1','Despertarse a la hora',{when:T,slot:'am',repeat:{every:1,unit:'day'}});t('t2','Gym antes de cenar',{when:T,slot:'am',time:'08:00'});
t('t3','Revisar planos de la línea',{when:T,slot:'pm',project:'p1',heading:'h1'});t('t4','Enviar avances al equipo',{when:T,slot:'pm',due:T});t('t5','Mejorar el portafolio',{when:d(-2),slot:'pm',check:[{id:'x',t:'Elegir fotos',d:true},{id:'y',t:'Textos',d:false}]});
t('t6','Planificar la tarea clave de mañana',{when:T,slot:'eve'});t('t7','Sin móvil 30 min antes de dormir',{when:T,slot:'eve'});
t('t8','Cerrar versión final',{project:'p1',heading:'h2',due:d(-1)});t('t9','Pedir presupuesto de anclajes',{project:'p1',done:Date.now()-864e5});t('t10','Medir postes',{project:'p1',heading:'h1',done:Date.now()-2*864e5});t('t14','Lista de material',{project:'p1',heading:'h1'});t('t15','Validar con obra',{project:'p1',heading:'h2',when:d(3)});
t('t11','Reservar hotel',{project:'p2',when:d(2)});t('t12','Comprar maleta',{project:'p2'});t('t13','Mirar estanterías',{project:'p3'});t('t16','Regar plantas',{area:'a2',when:d(1),repeat:{every:1,unit:'week',days:[4]}});t('t17','Idea: curso de fotografía',{});t('t18','Aprender a hacer pan',{some:true});
S.ready=true;commit({anim:false});})()

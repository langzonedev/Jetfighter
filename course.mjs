import {surface} from './flight.mjs?r=a8d405bc93628f88';

export const COURSE_START={x:-880,y:420,z:850,speed:155,throttle:.59};
export const COURSE_GATES=[
 [-880,420,1920,135],
 [-745,435,3150,145],
 [-220,405,4440,150],
 [490,350,5610,145],
 [1250,270,6670,135],
 [2050,205,7760,125]
].map(([x,y,z,radius],index,points)=>{
 const [px,,pz]=points[index-1]??[COURSE_START.x,0,COURSE_START.z];
 const length=Math.hypot(x-px,z-pz);
 return {x,y:Math.max(y,surface(x,z)+radius+48),z,radius,nx:(x-px)/length,nz:(z-pz)/length};
});

export function stepCourse(course,previous,current,dt){
 if(current.crash||course.index>=COURSE_GATES.length)return false;
 const {x,y,z,radius,nx,nz}=COURSE_GATES[course.index];
 const ahead=(s)=>(s.x-x)*nx+(s.z-z)*nz;
 const from=ahead(previous),to=ahead(current);
 if(from<=0&&to>0){
  const t=-from/(to-from);
  const side=(previous.x+(current.x-previous.x)*t-x)*nz-(previous.z+(current.z-previous.z)*t-z)*nx;
  const vertical=previous.y+(current.y-previous.y)*t-y;
  if(side*side+vertical*vertical<=radius*radius){
   course.index++;
   if(course.index===COURSE_GATES.length){course.elapsed+=dt*t;return true;}
  }
 }
 course.elapsed+=dt;
 return false;
}

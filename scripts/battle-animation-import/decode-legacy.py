"""Non-executing Ruby Marshal reader for Essentials animation data. No class instantiation."""
import sys,json,struct,pathlib,collections
class Reader:
 def __init__(self,b):
  assert b[:2]==b'\x04\x08';self.b=b;self.i=2;self.objects=[];self.symbols=[];self.classes=collections.Counter()
 def byte(self):c=self.b[self.i];self.i+=1;return c
 def long(self):
  n=self.byte();n=n-256 if n>127 else n
  if n==0:return 0
  if n>4:return n-5
  if n<-4:return n+5
  l=abs(n);v=int.from_bytes(self.b[self.i:self.i+l],'little');self.i+=l
  return v if n>0 else v-(1<<(8*l))
 def raw(self):
  l=self.long();assert 0<=l<=20_000_000
  v=self.b[self.i:self.i+l];self.i+=l;return v
 def ref(self,o):self.objects.append(o);return o
 def get(self,depth=0):
  if depth>64:raise ValueError('nesting too deep')
  t=chr(self.byte());g=lambda:self.get(depth+1)
  if t=='0':return None
  if t=='T':return True
  if t=='F':return False
  if t=='i':return self.long()
  if t==':':
   v=self.raw().decode('utf-8','replace');self.symbols.append(v);return v
  if t==';':return self.symbols[self.long()]
  if t=='@':return self.objects[self.long()]
  if t=='"':return self.ref(self.raw().decode('utf-8','replace'))
  if t=='f':return self.ref(float(self.raw().split(b'\x00')[0]))
  if t=='[':
   arr=self.ref([]);n=self.long();assert 0<=n<=1_000_000
   arr.extend(g() for _ in range(n));return arr
  if t=='{':
   d=self.ref({});n=self.long();assert 0<=n<=1_000_000
   for _ in range(n):k=g();d[k]=g()
   return d
  if t=='I':
   v=g();n=self.long();assert 0<=n<=1000
   for _ in range(n):
    k=g();x=g()
    if isinstance(v,dict):v[k]=x
   return v
  if t=='C':
   name=g();self.classes[name]+=1
   if name not in ['PBAnimations','PBAnimation']:raise ValueError('Unexpected class '+name)
   # subclassed arrays in this archive store ivars instead of array contents.
   before=len(self.objects);base=g()
   if not isinstance(base,list):raise ValueError('Unexpected base')
   obj={'__class__':name,'__base__':base};self.objects[before]=obj;return obj
  if t=='o':
   name=g();self.classes[name]+=1
   if name not in ['PBAnimTiming','PBAnimationTiming','RPG::Animation::Timing','RPG::AudioFile','Color','Tone']:raise ValueError('Unexpected object '+name)
   obj=self.ref({'__class__':name});n=self.long();assert 0<=n<=1000
   for _ in range(n):k=g();obj[k]=g()
   return obj
  if t=='u':
   name=g();self.classes[name]+=1
   if name not in ['Color','Tone','Table']:raise ValueError('Unexpected data class '+name)
   obj=self.ref({'__class__':name,'raw':self.raw().hex()});return obj
  raise ValueError(f'Unsupported tag {t!r} at {self.i-1}')
if __name__=='__main__':
 r=Reader(pathlib.Path(sys.argv[1]).read_bytes())
 try: obj=r.get()
 except Exception as e:
  print('position',r.i,'classes',r.classes,'next',repr(r.b[r.i:r.i+140]));raise
 print('bytes consumed',r.i,len(r.b),'classes',r.classes)
 a=obj['@array'];print('animations',len(a))
 for x in a:
  x['@timing']=[t for t in x.get('@timing',[]) if t.get('@timingType') in (1,2,3,4)]
 pathlib.Path(sys.argv[2]).write_text(json.dumps(a,ensure_ascii=False,separators=(',',':')))
 # Audio timing entries are excluded before data is written.


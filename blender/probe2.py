import inspect
from bl_ext.blender_org.mpfb.services.humanservice import HumanService as H
from bl_ext.blender_org.mpfb.services.targetservice import TargetService as T
for n in ['set_character_skin','add_mhclo_asset','add_builtin_rig']: print(n, inspect.signature(getattr(H,n)))
print([n for n in dir(T) if 'macro' in n.lower() or 'default' in n.lower()])
try: print(T.get_default_macro_info_dict())
except Exception as e: print('ERR', e)
import os
d="C:/Users/afifa/AppData/Roaming/Blender Foundation/Blender/5.1/extensions/.user/blender_org/mpfb/data"
for s in ['hair/short02','hair/short04','hair/short03','clothes/male_casualsuit03','clothes/male_casualsuit04','clothes/male_casualsuit06','eyes']:
    print(s, os.listdir(os.path.join(d,s))[:8])

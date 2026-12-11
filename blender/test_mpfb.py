import bpy, os, inspect
from bl_ext.blender_org.mpfb.services.humanservice import HumanService
from bl_ext.blender_org.mpfb.services.locationservice import LocationService
from bl_ext.blender_org.mpfb.services.assetservice import AssetService
print("CREATE SIG", inspect.signature(HumanService.create_human))
print("HS", [n for n in dir(HumanService) if not n.startswith('_')])
print("AS", [n for n in dir(AssetService) if not n.startswith('_')][:60])
for k in ['get_mpfb_data','get_user_data','get_system_data']:
    try: print(k, getattr(LocationService,k)())
    except Exception as e: print(k, 'ERR', e)
for t in ['skins','eyes','eyebrows','eyelashes','hair','clothes','proxymeshes','poses','expressions','rigs','teeth','tongue']:
    try: print(t, len(AssetService.list_mhclo_assets(t)) if t not in ('skins','poses','rigs','expressions') else '-', end=' | ')
    except Exception as e: print(t,'ERR',e, end=' | ')
print()

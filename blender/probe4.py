import bpy
g = bpy.data.node_groups.get('Yassine.body') or bpy.data.materials['Yassine.body'].node_tree.nodes['Yassine.body'].node_tree
print('BODY GROUP inputs:', [(i.name, getattr(i,'default_value',None) if not hasattr(getattr(i,'default_value',None),'__len__') else tuple(i.default_value)) for i in bpy.data.materials['Yassine.body'].node_tree.nodes['Yassine.body'].inputs])
for n in g.nodes:
    if n.type=='TEX_IMAGE': print('  BODY IMG', n.name, n.image.name if n.image else None, n.image.filepath if n.image else '')
eye = bpy.data.materials['Yassine.high-poly'].node_tree.nodes['EnhancedEye']
print('EYE inputs:', [i.name for i in eye.inputs])
for mn in ['Yassine.male_casualsuit02','Yassine.short02']:
    for n in bpy.data.materials[mn].node_tree.nodes:
        if n.type=='TEX_IMAGE': print(mn, n.image.filepath)

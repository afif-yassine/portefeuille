import bpy
for mn in ['Yassine.body','Yassine.male_casualsuit02','Yassine.short02','Yassine.high-poly']:
    m = bpy.data.materials.get(mn)
    if not m: print('NO', mn); continue
    print('==', mn)
    for n in m.node_tree.nodes:
        extra = n.image.name if n.type=='TEX_IMAGE' and n.image else (n.node_tree.name if n.type=='GROUP' else '')
        print('  ', n.type, n.name, extra, [i.name for i in n.inputs if i.is_linked][:6])

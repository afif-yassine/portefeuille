import bpy
m = bpy.data.materials[5]
print('MAT', m.name, m.use_nodes)
for n in m.node_tree.nodes: print(' N', n.type, n.name, [ (i.name, [l.from_node.name for l in i.links]) for i in n.inputs if i.links])

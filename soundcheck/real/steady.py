def steady(root,out):
    """The engine tells its sound thread about the walls by message, and a render faster than life can begin before they land: the same
    place then comes out a little different each time. So the render waits a moment first. Engines from 2.12 do this themselves."""
    s=open(root+'/realism/ir.cjs').read();a='await c.startRendering()';i=s.index(a)
    if 'suspend(.005)' not in s:s=s[:i]+'await(c.suspend(.005).then(()=>setTimeout(()=>c.resume(),60)),c.startRendering())'+s[i+len(a):]
    f=root+'/realism/ir-steady.cjs';open(f,'w').write(s);return f

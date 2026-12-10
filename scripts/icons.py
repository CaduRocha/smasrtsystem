import json,re,os,sys
ds=json.load(open('scripts/ds_icons.json'))
extra="users user user-circle microphone-stage presentation handshake ticket couch kanban list-checks calendar-dots map-pin chart-bar chart-pie-slice upload-simple whatsapp-logo envelope-simple phone instagram-logo linkedin-logo youtube-logo clock funnel list dots-six-vertical lock-simple link tag wallet arrow-circle-up arrow-circle-down star sign-out bell gear lightning coffee train bus wheelchair bowl-food megaphone crown file-arrow-up paperclip chat-circle-dots trophy rocket-launch identification-card clipboard-text check-square arrows-clockwise sliders-horizontal hand-coins armchair columns rows calendar navigation-arrow car-profile qr-code certificate seal-check books play-circle export globe-hemisphere-west caret-double-right warning-diamond flag".split()
base=sys.argv[1]
for n in extra:
    s=open(os.path.join(base,n+'.svg')).read()
    inner=re.search(r'<svg[^>]*>(.*)</svg>',s,re.S).group(1)
    ds['i-'+n]=inner
names=sorted(ds)
lines=['// Gerado por scripts/icons.py: sprite do DS (64) + Phosphor Regular adicionais.','export const ICONS = {']
for k in names:
    lines.append(f'  {json.dumps(k[2:])}: {json.dumps(ds[k])},')
lines.append('} as const;')
lines.append('export type IconName = keyof typeof ICONS;')
open('packages/shared/src/components/ds/icons-data.ts','w').write('\n'.join(lines)+'\n')
print(len(names))

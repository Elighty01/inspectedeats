// "Page not found": if the address was a restaurant, open its record another way.
import { base, load, shardOf } from './find.js';

const id = /\/r\/(?:.*-)?(\d{6,9})\/?$/.exec(location.pathname)?.[1];
if (id) load(shardOf(id)).then((s) => { if (s[id]) location.replace(`${base}r/?id=${id}`); }).catch(() => {});

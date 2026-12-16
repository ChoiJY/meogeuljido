import {VectorTile} from '@mapbox/vector-tile'
import {PbfReader} from 'pbf'
window.readMapTile=buf=>new VectorTile(new PbfReader(new Uint8Array(buf))).layers

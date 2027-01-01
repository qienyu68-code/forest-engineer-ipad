import fleet from '../fleet/app.js'
import {extend} from './store.mjs'
export default {...fleet,Store:extend(fleet.Store)}

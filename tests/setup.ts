import 'fake-indexeddb/auto'

process.env.TZ = 'Asia/Kolkata'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

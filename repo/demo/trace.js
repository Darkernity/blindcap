const traces = {
  b: {
    paid: 'B',
    denial: {
      layer: 'rpc-simulate',
      method: 'confidential_transfer_from',
      code: 3702,
      latestLedger: 6483041,
      evidence: 'b/denied.json',
      hash: null,
    },
    grant: {
      readback: 'rpc/732b4d1cb4e4f50c918993fc39242289b7d2450cdcfdb9d9b015908049e6c90f.json',
      ledger: 6483040,
    },
    pay: {
      readback: 'rpc/3717fd731cbf7aefc7d2f33fe7a7b7ee596e4dbc146144262726f498d688af78.json',
      ledger: 6483044,
    },
    revoke: {
      readback: 'rpc/bb43cd1fd26e8148106a78a3d0e787507ea14ddf6d514451aaaf19587679e791.json',
      ledger: 6483046,
    },
  },
  'b-reopen': {
    paid: 'C',
    denial: {
      layer: 'rpc-simulate',
      method: 'confidential_transfer_from',
      code: 3702,
      latestLedger: 6483053,
      evidence: 'b-reopen/denied.json',
      hash: null,
    },
    grant: {
      readback: 'rpc/4dd5216dad4f94aa283b8fd8e053187292e71fb4a412a0a3977c5d69d84e1834.json',
      ledger: 6483052,
    },
    pay: {
      readback: 'rpc/00c1f0a61ccf98762a02d08970e5ba14af44ddc1b108dab3243a06f3016034e4.json',
      ledger: 6483056,
    },
    revoke: {
      readback: 'rpc/34669ca4d9c9c471d8512c6ca43a3ba901b1a5413d3221970e18d982d9d65eb9.json',
      ledger: 6483058,
    },
  },
};

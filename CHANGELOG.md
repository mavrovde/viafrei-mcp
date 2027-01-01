# Changelog

All notable changes to this package are documented here. The format follows Keep
a Changelog and the versions follow Semantic Versioning.

release-please writes each release's block from the Conventional Commits merged since the last release; there is no hand-kept Unreleased section.

History note: on 2026-12-02 this repository's history was rewritten to remove third-party data from test fixtures; every tag was re-pointed to its rewritten commit, and the commit links and provenance of older releases name the pre-rewrite commits.

## [2.29.0](https://github.com/mavrovde/viafrei-mcp/compare/v2.28.0...v2.29.0) (2027-01-01)


### Added

* driving rules in the reader's language, and answers that say where and how many ([4b7f8ee](https://github.com/mavrovde/viafrei-mcp/commit/4b7f8ee8c74993201a9a8f584f36754e2dd76ac7))
* driving rules in the reader's language, and answers that say where and how many ([ffefc81](https://github.com/mavrovde/viafrei-mcp/commit/ffefc817d65f3df75a09c6fe049b43d8f930d521))

## [2.28.0](https://github.com/mavrovde/viafrei-mcp/compare/v2.27.3...v2.28.0) (2027-01-01)


### Added

* **places:** a place without a name of its own is shown by its kind, operator and street ([9d2c107](https://github.com/mavrovde/viafrei-mcp/commit/9d2c10784f00df7f09b0c835a2574903ded16201))
* **places:** a place without a name of its own is shown by what it is, by whom and where ([f037e03](https://github.com/mavrovde/viafrei-mcp/commit/f037e0314e86e4560383bb68291c2b4ca53ddd08))


### Fixed

* **places:** no name of a place, junction or stop loses an answer or leaves a hole in its line ([1b7c355](https://github.com/mavrovde/viafrei-mcp/commit/1b7c3557030fe930a3c067bf03e7638f51911587))
* **places:** the timetable's board of a station without a name; the sweep asks every tool and branch ([14598a6](https://github.com/mavrovde/viafrei-mcp/commit/14598a63bf0f4aa9a0766935dd31bc5491bb84a0))

## [2.27.3](https://github.com/mavrovde/viafrei-mcp/compare/v2.27.2...v2.27.3) (2026-12-31)


### Fixed

* **places:** a square with its town, a bare station word, a road with a town; the charger watch opens ([1a29fc1](https://github.com/mavrovde/viafrei-mcp/commit/1a29fc163216450a27ff871b2379b107abacbeef))
* **server:** the documented examples work on the real data ([f2ff6ec](https://github.com/mavrovde/viafrei-mcp/commit/f2ff6eccb96568e5057faa43726dfdd3ad34dabb))
* **server:** the town beside a comma is the part that lies there ([fd7361e](https://github.com/mavrovde/viafrei-mcp/commit/fd7361e380eca89b33877e1fc276d7507c965d17))


### Documentation

* **tools:** the charging answer no longer promises siteIds ([af55261](https://github.com/mavrovde/viafrei-mcp/commit/af552613c95ed9135a2b7d59133cbe123a49dd65))

## [2.27.2](https://github.com/mavrovde/viafrei-mcp/compare/v2.27.1...v2.27.2) (2026-12-31)


### Fixed

* **answers:** refusals name the argument, works their nearest town, trains their kind ([facdecc](https://github.com/mavrovde/viafrei-mcp/commit/facdecc817e0bb75e958216fce17dfa346cc84c0))
* **server:** a refusal names the argument, a train its kind, a unit itself once ([7980813](https://github.com/mavrovde/viafrei-mcp/commit/79808133b361af9b975c0a028ca2061a2ab30111))
* **server:** near a town is not in it; a refusal names this tool's argument ([e9d7da0](https://github.com/mavrovde/viafrei-mcp/commit/e9d7da0023a9be0a10da81c09ea801c0c1b2636b))

## [2.27.1](https://github.com/mavrovde/viafrei-mcp/compare/v2.27.0...v2.27.1) (2026-12-31)


### Fixed

* **places:** a station named with its town is found, and the documented examples work ([595d6af](https://github.com/mavrovde/viafrei-mcp/commit/595d6af98bbaf2548df58d3071d5b8bcce65fcdc))
* **stations:** a stop of the bare name is the town's only where it is known ([b167193](https://github.com/mavrovde/viafrei-mcp/commit/b167193501912a991cf3c24093a5a04bac05a174))
* **tools:** the schemas' own examples work, and what is held is said ([c35ecc4](https://github.com/mavrovde/viafrei-mcp/commit/c35ecc4735586313d7fd1b1f507edb82c822808d))

## [2.27.0](https://github.com/mavrovde/viafrei-mcp/compare/v2.26.2...v2.27.0) (2026-12-31)


### Added

* **server:** what an empty answer may be taken for, one step for every tool ([0ce6457](https://github.com/mavrovde/viafrei-mcp/commit/0ce6457a464ef8fd28e0cd39e8929dbeae42dac3))
* **server:** what an empty answer may be taken for, one step for every tool ([2ea25b8](https://github.com/mavrovde/viafrei-mcp/commit/2ea25b844824bb593f5c5d2012351ca52eeb0afb))


### Fixed

* **departures:** no timetable loaded is not "nothing leaves" ([d2d0608](https://github.com/mavrovde/viafrei-mcp/commit/d2d0608b938ab7d5888dc474b0adc10966488a55))
* **departures:** what a board does not know stands before what it lists ([4a0f863](https://github.com/mavrovde/viafrei-mcp/commit/4a0f86373e1da4e8b13909773f5303f3d7e4c897))
* **departures:** what a board does not know stands before what it lists ([c40733f](https://github.com/mavrovde/viafrei-mcp/commit/c40733fa39008857e7799f882b791ee32d63f68d))
* **server:** data is out of date only where every source asked is behind ([ab11045](https://github.com/mavrovde/viafrei-mcp/commit/ab110452d5e06ca807752e24ca62f927db5b5490))
* **weather:** one warnings feed behind is enough to doubt an all-clear ([f273062](https://github.com/mavrovde/viafrei-mcp/commit/f273062ff2d17594c86ab65f0388b60b66435fe2))


### Build and CI

* an outside service is asked again inside the step ([ab5f806](https://github.com/mavrovde/viafrei-mcp/commit/ab5f806f704a9529d7f50f14865eb274dd78a49a))
* an outside service that does not answer once makes no run red ([08388fe](https://github.com/mavrovde/viafrei-mcp/commit/08388fec0d7882d4668f3b3fb79c2736a3a30136))
* automatic updates take no machine from a release ([cf51b09](https://github.com/mavrovde/viafrei-mcp/commit/cf51b0902e4d0eed7ac4b3b0674d53b44c3340cd))

## [2.26.2](https://github.com/mavrovde/viafrei-mcp/compare/v2.26.1...v2.26.2) (2026-12-31)


### Fixed

* **server:** no false all-clear about weather warnings ([5a473e9](https://github.com/mavrovde/viafrei-mcp/commit/5a473e9984d6531e8d6a34adc3e81f86e6331ab0))
* **weather:** data left out, a cut list and a place not judged are not known either ([0441654](https://github.com/mavrovde/viafrei-mcp/commit/0441654b9fca85eeba287d456e2c062d5e14ed3e))
* **weather:** no all-clear for a Land, an area or a point abroad from one point ([c8349b3](https://github.com/mavrovde/viafrei-mcp/commit/c8349b3da5dfaadfa4547ecd0744c4bc48206ac6))
* **weather:** old or partly read data is no "no warning" ([ebc11f8](https://github.com/mavrovde/viafrei-mcp/commit/ebc11f8ce44a6d6960efa696119f6ef2f3d928e5))

## [2.26.1](https://github.com/mavrovde/viafrei-mcp/compare/v2.26.0...v2.26.1) (2026-12-31)


### Fixed

* **ci:** a shard of the night that ran out of time is dealt anew ([2c90638](https://github.com/mavrovde/viafrei-mcp/commit/2c90638d3ca3e7c9a17c791a370af4a04c084b81))
* **ci:** a shard of the night that ran out of time is dealt anew ([ab837f8](https://github.com/mavrovde/viafrei-mcp/commit/ab837f8aab94ba38375f378ffb2c57c4301a7a42)), closes [#437](https://github.com/mavrovde/viafrei-mcp/issues/437)
* **server:** a question makes no new formatters, its memory is bounded ([4c7ece8](https://github.com/mavrovde/viafrei-mcp/commit/4c7ece88b1aca3e4a547f519cf8b0930b1e31e83))
* **server:** an answer keeps its formatters and writes each entry once ([2174d87](https://github.com/mavrovde/viafrei-mcp/commit/2174d87c28e9e5bd5989a53768a16ece8d5f1086))


### Documentation

* **release:** a red night is asked before the merge, and a faulty program is not tagged ([d16d4f9](https://github.com/mavrovde/viafrei-mcp/commit/d16d4f965645a59a149d085abc85cfb3935d34f7))


### Build and CI

* a release goes out when it is ready, the nights are its insurance ([bd9ada9](https://github.com/mavrovde/viafrei-mcp/commit/bd9ada907caf909831c06481d2bd27219ae22c8f))
* a release goes out when it is ready, the nights are its insurance ([3b719ac](https://github.com/mavrovde/viafrei-mcp/commit/3b719ac26c3da899311b86b78da152516a454764))
* every step of a night judges, or says by its name that it does not ([aab7778](https://github.com/mavrovde/viafrei-mcp/commit/aab777898b7da3b4c79255cdcf9b5ca312d6821a))
* heavy tests run once a night, a release waits for none of them ([8b0418b](https://github.com/mavrovde/viafrei-mcp/commit/8b0418b6e1e8337fd3c8cc1c480f728a97174cd8))
* the mutants run once a night, and no release waits for them ([0826e6b](https://github.com/mavrovde/viafrei-mcp/commit/0826e6b218e04a54b56c42220711c0ab58861fbe))
* the night judges what changed as strictly as a release did ([85f026c](https://github.com/mavrovde/viafrei-mcp/commit/85f026c9a0ece076247842a104db38d8201ae677))

## [2.26.0](https://github.com/mavrovde/viafrei-mcp/compare/v2.25.0...v2.26.0) (2026-12-31)


### Added

* every kind of place says what is stated of it, by one formatter from data ([96db796](https://github.com/mavrovde/viafrei-mcp/commit/96db7961508f7c12473ef2eb223877fef5fcb220))
* **server:** built on viafrei-api 2.40.0, with the car parks at exits read page by page ([7d13083](https://github.com/mavrovde/viafrei-mcp/commit/7d13083067701abf7aeaf9021e4835e23a8ea6ca))
* the assistant says all that is stated of a place, whatever its kind ([36651c6](https://github.com/mavrovde/viafrei-mcp/commit/36651c67344e37c436b493401a658c825adc0e8c))


### Fixed

* conditions, rules and kinds are said as they are stated, and the car parks at a motorway's exits ([4bd50b4](https://github.com/mavrovde/viafrei-mcp/commit/4bd50b4aa612fdf52b8df29b999e044facad519a))
* **facts:** a word never says more, or something else, than is stated ([4b200ed](https://github.com/mavrovde/viafrei-mcp/commit/4b200ed8da9e31c1ea687d35abce5fa385808809))
* **facts:** the same words as the site, and a meeting point of car pools is no P+R ([9bed4c4](https://github.com/mavrovde/viafrei-mcp/commit/9bed4c4fdc784a2ecf9c7ddf2b6f7fb2f250568b))
* **facts:** what holds in general is never lost beside a condition, and sites behind terms are not none ([c3c933b](https://github.com/mavrovde/viafrei-mcp/commit/c3c933b3c813b1d3128e809bca16a34c36b0a8f5))
* **parking:** sites that wait behind terms are said first, in a town as on a road ([7465d0e](https://github.com/mavrovde/viafrei-mcp/commit/7465d0efde1a8bd928b86c3d26bef1def7dd47a7))
* **stations:** a side of the rail lamp not known here is said as trains ([731e3a3](https://github.com/mavrovde/viafrei-mcp/commit/731e3a3dd2ad8d6a40c07ea7ef35953d579e0d65))

## [2.25.0](https://github.com/mavrovde/viafrei-mcp/compare/v2.24.2...v2.25.0) (2026-12-30)


### Added

* **server:** who may park, opening hours, fees and station services are said ([99d8f4f](https://github.com/mavrovde/viafrei-mcp/commit/99d8f4fe024af1da8a8aa79f53b3b84b55c9930b))
* whom a car park is for, hours, fees and station services in every answer ([836cbb6](https://github.com/mavrovde/viafrei-mcp/commit/836cbb60493ddd5f4927d2eb27a41a1d0e81c1f6))


### Fixed

* **server:** no answer is lost by one missing field, and none claims more than was read ([325aaeb](https://github.com/mavrovde/viafrei-mcp/commit/325aaeb674c1874fcad97c40eda92f4606ec87b6))


### Build and CI

* **mutation:** a shard is as long as its plan says ([7e64c6f](https://github.com/mavrovde/viafrei-mcp/commit/7e64c6f1a60211d09470c995ccfb8d5bea35e37e))
* **mutation:** the judged plan by its name, and measured costs for the shards ([f9b4f10](https://github.com/mavrovde/viafrei-mcp/commit/f9b4f1029e3a674375fba8542217605a4003cf56))
* **mutation:** the lines of the planned mutants are counted from 1 ([2d79af5](https://github.com/mavrovde/viafrei-mcp/commit/2d79af530e7a1d44f917a9027fbf684f63dfe973))
* **mutation:** what a cut-off shard did not report never costs nothing ([4f3907b](https://github.com/mavrovde/viafrei-mcp/commit/4f3907b7fe8ca6a41df2e53ecf6c8c742f39324e))
* **release:** a plan judged before the tag is found also when it is the only artifact ([fdaa933](https://github.com/mavrovde/viafrei-mcp/commit/fdaa933f1508d423f79187e61444aea34cb62c95))

## [2.24.2](https://github.com/mavrovde/viafrei-mcp/compare/v2.24.1...v2.24.2) (2026-12-30)


### Fixed

* **charging:** the lowest price of a charging record is taken among prices of one tax kind ([faac274](https://github.com/mavrovde/viafrei-mcp/commit/faac27402577a72a9165b0759c655418250bc556))
* **server:** a name the search refuses may also be too long ([3a2fee6](https://github.com/mavrovde/viafrei-mcp/commit/3a2fee686cf4f7a1b3c2e512259e61fb24d7f0f2))
* **server:** an envelope said by its credits alone never dates an answer ([eea6dc4](https://github.com/mavrovde/viafrei-mcp/commit/eea6dc4b6a688f0caa2847dd66cac5b614fd2640))
* **server:** an unknown value never ends as the harmless one ([ff47858](https://github.com/mavrovde/viafrei-mcp/commit/ff4785841176ce55ae11802578e5015e35d74aed))
* **tools:** a value the API adds is said as not known, never as one of the known ones ([7abbd2f](https://github.com/mavrovde/viafrei-mcp/commit/7abbd2fce347e8e4c833d2a01ffb5760007a22d9))
* **tools:** a value the server does not know is never said as one it knows ([93e0d77](https://github.com/mavrovde/viafrei-mcp/commit/93e0d775d6a8c21039d08090bbc6da324fa1e19c))


### Documentation

* **changelog:** 2.24.0 and 2.24.1 were tagged and never published ([8fd13c3](https://github.com/mavrovde/viafrei-mcp/commit/8fd13c34cbbf78b3ad282d89949eb92e44cc4c7d))


### Build and CI

* **release:** the mutants of a release are judged on its pull request, before the tag ([66e76eb](https://github.com/mavrovde/viafrei-mcp/commit/66e76eb49b5c82e8e90da80f37b86bfd8a43fede))

## [2.24.1](https://github.com/mavrovde/viafrei-mcp/compare/v2.24.0...v2.24.1) (2026-12-30)

Tagged, never published: no image and no npm package carry this version; see the next release.


### Fixed

* **tests:** a mutation run leaves out the cases that read the sources, which had stopped 2.24.0 ([ff804cb](https://github.com/mavrovde/viafrei-mcp/commit/ff804cba57476f795cc54c7450888470103c825b))
* **tests:** a test that reads the sources is left out of a mutation run ([e481d51](https://github.com/mavrovde/viafrei-mcp/commit/e481d511f3bac5c2efe6d0814ce19397c0eec052))


### Documentation

* **release:** the notes of 2.24.0 say that it was not published ([e77162c](https://github.com/mavrovde/viafrei-mcp/commit/e77162c03fefabb8d8f44166454abe31bcabad7b))

## [2.24.0](https://github.com/mavrovde/viafrei-mcp/compare/v2.23.0...v2.24.0) (2026-12-30)

Tagged, never published: no image and no npm package carry this version; see the next release.


### Added

* **places:** a place is taken only when it is the one named ([e55fba5](https://github.com/mavrovde/viafrei-mcp/commit/e55fba58a22b00c898f961adaaca21d118863c9c))
* **places:** a place is taken only when the text names it ([94fc57f](https://github.com/mavrovde/viafrei-mcp/commit/94fc57f4f4ca4f27938b9e5296af6c252367f884))
* **places:** viafrei://place/{query} says an honest no, and offered stops carry their ids ([31e3e5f](https://github.com/mavrovde/viafrei-mcp/commit/31e3e5fd3073cdc15c25056b780553614f06b181))
  - Read differently by a client: where the text names no place, `viafrei://place/{query}` holds an object
    `{"found": 0, "query": ..., "candidates": [...]}` in place of a list of similar names, with up to three places to
    choose between, and `ambiguous` or `outsideGermany` set to true where that is the reason. Named places are a list as before.
  - When a tool asks which place or stop is meant, each entry of `structuredContent.candidates` carries `kreis`, a stop
    also `stopId` (for `get_departures`), a railway station `evaNo` (for the station tools).


### Fixed

* **places:** a town asked as a station is answered at its main station ([372dec6](https://github.com/mavrovde/viafrei-mcp/commit/372dec64507ddf0ca7c92e7dedf325b87678eaeb))
  - For who runs the server: `VIAFREI_TOWN_REACH_M` (15000, from 1000 to 50000) is how far from a town's centre its
    main station may stand.
* **tools:** a thing is not known only when the API says so ([5a71998](https://github.com/mavrovde/viafrei-mcp/commit/5a71998691dd03f845e50e232b435ab4bb2ff9ca))


### Build and CI

* the pre-release job runs against API 2.37.0 ([8b83542](https://github.com/mavrovde/viafrei-mcp/commit/8b83542b5731168213da984d25b31ac513921744))

## [2.23.0](https://github.com/mavrovde/viafrei-mcp/compare/v2.22.3...v2.23.0) (2026-12-29)


### Added

* **fuel:** every fuel price says when it was refreshed ([7b8d93b](https://github.com/mavrovde/viafrei-mcp/commit/7b8d93bcf71db6f7cbd19326178e7c6c6b77187d))
* **fuel:** every fuel price says when it was refreshed ([6cc1927](https://github.com/mavrovde/viafrei-mcp/commit/6cc1927e8e706e632bbcc41068c51818c070a1c3))


### Fixed

* **fuel:** one kind of space in a refreshed date on every Node version ([60a3353](https://github.com/mavrovde/viafrei-mcp/commit/60a3353af37bf2d170622e5c41d9694da5a82bdc))
* **fuel:** Ukrainian says "об 11:23" before eleven ([98d0161](https://github.com/mavrovde/viafrei-mcp/commit/98d0161a70e3649eb6c08c29a01e4a84247a7af9))
* **home:** the server's page says what is true today ([0208b7f](https://github.com/mavrovde/viafrei-mcp/commit/0208b7ffb8b1447cbff7d758182fc7fede31788b))
* **home:** the sharing tool gives shared bikes; what is not covered abroad ([b484503](https://github.com/mavrovde/viafrei-mcp/commit/b484503aed99c424f352c30700a7f22576fdaf12))


### Documentation

* a README of a quarter of its length, and documents that say what runs today ([40afcb6](https://github.com/mavrovde/viafrei-mcp/commit/40afcb603378968b86b522424908e46341c42761))
* a short README, the recorded answers in ANSWERS.md, a check of links ([d035a2c](https://github.com/mavrovde/viafrei-mcp/commit/d035a2c92cdf063a95d2332b6d6262128706db6e))
* **api:** API.md names distanceM, which only the old README told ([b073c85](https://github.com/mavrovde/viafrei-mcp/commit/b073c85c6c25d8d2af8f852bb6dbd8ffd1a96ba5))
* SOURCES.md lists the 379 sources of server 2.22.3, compared line by line on 2026-12-29 ([399b31d](https://github.com/mavrovde/viafrei-mcp/commit/399b31d26b5a60f46eec36ec7a1186f61eaa472b))
* SOURCES.md lists the 379 sources of today, and states the ODbL offer itself ([57295a7](https://github.com/mavrovde/viafrei-mcp/commit/57295a740eaa640a6fdb7dbda84381bd9671c382))
* what is not covered, a fresh snapshot of the catalogue, and links that arrive ([d05315d](https://github.com/mavrovde/viafrei-mcp/commit/d05315d5cd58257a402f4f099309980089b493cb))
* where the ODbL offer stands, and P+R NRW without a version ([6752dde](https://github.com/mavrovde/viafrei-mcp/commit/6752dde9b7aa6f51dcc6aa01799dc471f3efe1f7))

## [2.22.3](https://github.com/mavrovde/viafrei-mcp/compare/v2.22.2...v2.22.3) (2026-12-28)


### Fixed

* **release:** a mutation runner gets 2 GB and starts anew after fifteen mutants ([2982a3e](https://github.com/mavrovde/viafrei-mcp/commit/2982a3e7d9c3f47b51738aba769047db52eadd95))
* **release:** a mutation runner starts anew after fifteen mutants, and the machine tells its memory ([f7642af](https://github.com/mavrovde/viafrei-mcp/commit/f7642af30f884e67772b70e873eb1b4b49e2a529))
* **release:** a test runner is renewed after five mutants ([6581414](https://github.com/mavrovde/viafrei-mcp/commit/65814141a8251d4a4f7f034d74d2c888317b0806))
* **release:** six word tables are built in functions, the two pools go ([2e7ac81](https://github.com/mavrovde/viafrei-mcp/commit/2e7ac8109b5efe7e321b1f6aebbb80e5c1f8745b))
* **release:** the full mutation run is cut finer for two runners a machine ([c30663e](https://github.com/mavrovde/viafrei-mcp/commit/c30663e0c6f13c75ef391d46109bc68c64615a40))
* **release:** the test runners share two memory pools ([570fc62](https://github.com/mavrovde/viafrei-mcp/commit/570fc6200568fa1e7df570f3bea31de1dff0387c))
* **release:** two mutation runners share a machine, not four ([f4fef2b](https://github.com/mavrovde/viafrei-mcp/commit/f4fef2b71ed5dd7d1af8bedd20439fa89d335fff))
* **release:** two mutation runners share a machine, with 2 GB of heap each ([70a4e79](https://github.com/mavrovde/viafrei-mcp/commit/70a4e79ff7dc1c294f77fa0f80bac0354d21039d))

## [2.22.2](https://github.com/mavrovde/viafrei-mcp/compare/v2.22.1...v2.22.2) (2026-12-28)


### Fixed

* **release:** a walk through the pages of a road ends where a page brings nothing new ([bd9af9b](https://github.com/mavrovde/viafrei-mcp/commit/bd9af9b5f9e1c08392f2ac12a977dc9a28f5ee69))
* **release:** a walk through the pages of a road ends where a page brings nothing new ([ac6f7ec](https://github.com/mavrovde/viafrei-mcp/commit/ac6f7ec23c70fbb1e5ad6c9c3f3782a05e18ec39))

## [2.22.1](https://github.com/mavrovde/viafrei-mcp/compare/v2.22.0...v2.22.1) (2026-12-28)


### Fixed

* **release:** the paging test of a long road reads some 20 pages, not 185 ([efa9ca1](https://github.com/mavrovde/viafrei-mcp/commit/efa9ca1843077bbe966e16f47cb9479862299c70))
* **release:** the paging test of a long road reads some 20 pages, not 185 ([8069079](https://github.com/mavrovde/viafrei-mcp/commit/8069079293c198266c9b5f9a31526c995794c4e8))

## [2.22.0](https://github.com/mavrovde/viafrei-mcp/compare/v2.21.1...v2.22.0) (2026-12-28)


### Added

* **roads:** dangers come first in every answer, and a train of several numbers is one departure ([93ced11](https://github.com/mavrovde/viafrei-mcp/commit/93ced11e2a5dfcaadcef4b4d1eecab5e3fb6f982))
* **trains:** a night train of several numbers is one departure with its further names ([ff89625](https://github.com/mavrovde/viafrei-mcp/commit/ff896250cbef577a0ea3a5f771781d7465be78f5))


### Fixed

* **answers:** a day of another year is said with its year ([24713d6](https://github.com/mavrovde/viafrei-mcp/commit/24713d6a6ae3ea01a78a410bb6fb5b63da517a2f))
* **departures:** the platform's noun is a word in every language, never its code ([84c95fd](https://github.com/mavrovde/viafrei-mcp/commit/84c95fd81dcd5ca6d9772d44e311e4e31f8e7e89))
* **roads:** a jam's place is read from the message's own text before its bare point ([a3c8e6e](https://github.com/mavrovde/viafrei-mcp/commit/a3c8e6e068cc3ecccc36143623d9b42ddb8c6313))
* **roads:** a police message of more than 100 characters no longer fills the first line of a jam ([f37b92f](https://github.com/mavrovde/viafrei-mcp/commit/f37b92f2da9a51c2f69e94b1823195115921b6c0))
* **roads:** an answer over several roads names every road asked, and shares its limit ([236634a](https://github.com/mavrovde/viafrei-mcp/commit/236634a4dad02ac8f1a6477feb3d4ba2dcfcc15e))
* **roads:** for one road `events` ends where the text is full and the rest follows by cursor; a danger is named by a whole word, never inside "Fahrstreifen" or "Ortsteile" ([080365e](https://github.com/mavrovde/viafrei-mcp/commit/080365eac9b77ff33196effc14f4637adff6dec8))
* **roads:** no limit hides a danger: wrong-way drivers, hazards and accidents first on every road, read a page and cut afterwards; the limit is 20 in the schema as in the code ([7bd71d5](https://github.com/mavrovde/viafrei-mcp/commit/7bd71d5eefeb67f5283c408671946ca02b9e1820))
* **roads:** one order on every page: beside a place, or where the dangers are read on their own, each entry comes once; a Land and a position say what they leave out ([6bba9bf](https://github.com/mavrovde/viafrei-mcp/commit/6bba9bff625ce55ecfdc7eb3b71603d6039cd0f9))
* **roads:** restrictions beside an answer are counted "at least" where more exist, each once in the data too, and the notes are about those shown ([6907911](https://github.com/mavrovde/viafrei-mcp/commit/6907911e524466fb065c71a47344897cf3bb70f5))
* **roads:** somebody or something on the road leads the list in whatever words the publisher says it; the lamp keeps the rule of the API ([aecd2b8](https://github.com/mavrovde/viafrei-mcp/commit/aecd2b85ae345457a67b1caaefdf396273361916))
* **roads:** the events of check_autobahn_traffic are ordered by gravity, no longer grouped by road (`road` stands on each); the default limit is 20 ([42ea9a2](https://github.com/mavrovde/viafrei-mcp/commit/42ea9a216265e38eaffec407423881fc60b1ace9))
* **roads:** the reason "narrowing" is works or a restriction, and the roadworks ahead name the restriction ([9432a35](https://github.com/mavrovde/viafrei-mcp/commit/9432a356cbe610522cc0f6cdc86e9c722582e606))

## [2.21.1](https://github.com/mavrovde/viafrei-mcp/compare/v2.21.0...v2.21.1) (2026-12-27)


### Fixed

* **roads:** "yakınında" and "на км" in the guidance and the kilometre posts ([127455c](https://github.com/mavrovde/viafrei-mcp/commit/127455cc498542382538470bca74e3503cc3dd6a))
* **roads:** a jam or works at one junction names it once, never "between X and X" ([e422dd9](https://github.com/mavrovde/viafrei-mcp/commit/e422dd95b5b29be71d86cca40792f555878e27ac))
* **roads:** one junction is named once, never "between X and X" ([e7879d6](https://github.com/mavrovde/viafrei-mcp/commit/e7879d68acc8c2c0a9139aa7f9de21b5bc02cec1))
* **roads:** the same end is named once in every line of a stretch ([25f9eb1](https://github.com/mavrovde/viafrei-mcp/commit/25f9eb18130c2b057b29a53fc9563b46dbab030f))


### Changed

* **roads:** the words for one place are a plain function ([0b9e72a](https://github.com/mavrovde/viafrei-mcp/commit/0b9e72ac701e147d0e7ec831078e6f91221cc72d))

## [2.21.0](https://github.com/mavrovde/viafrei-mcp/compare/v2.20.1...v2.21.0) (2026-12-27)


### Added

* **roads:** a closed road is said to be closed, from when, and counted apart ([#411](https://github.com/mavrovde/viafrei-mcp/issues/411)) ([d70b50f](https://github.com/mavrovde/viafrei-mcp/commit/d70b50f53640b4c86c835d249c7c32075bb948b5))


### Fixed

* **roads:** "none" only when every entry was read, and what is over is set aside before the list is cut ([a93ba8d](https://github.com/mavrovde/viafrei-mcp/commit/a93ba8d57a1700a7403413d614ad57e9ebbd86ee))
* **roads:** a closed road among the roadworks ahead is said to be closed ([077b470](https://github.com/mavrovde/viafrei-mcp/commit/077b470f44dc1b7a35b4eb710d93aee3de6e7cdf))
* **roads:** a closure says from when, what is over closes nothing, and a road's closures are read ([7d378fe](https://github.com/mavrovde/viafrei-mcp/commit/7d378fe090c49aec5ccafb6fb34ad6c091111f7d))


### Changed

* **i18n:** the Romanian "de" is a function, no table built at the start ([4e3cac4](https://github.com/mavrovde/viafrei-mcp/commit/4e3cac497b5ce098f212a039d54f84d197c1187f))

## [2.20.1](https://github.com/mavrovde/viafrei-mcp/compare/v2.20.0...v2.20.1) (2026-12-26)


### Fixed

* **api:** a 410 of the API is told as not found, not as a failure ([d1ae1f9](https://github.com/mavrovde/viafrei-mcp/commit/d1ae1f907716fb3553f21b07abd46a7aaa551d0b)), closes [#407](https://github.com/mavrovde/viafrei-mcp/issues/407)
* **places:** a Land beside a town is where it lies, and sections are said once ([d7be72d](https://github.com/mavrovde/viafrei-mcp/commit/d7be72d47d6e46f85a515c49b4eb4728122d990d))
* **places:** a Land's name beside a street alone is a town in that Land ([5829311](https://github.com/mavrovde/viafrei-mcp/commit/58293116ff19408da6a4ca5c4f20d44430a55ebe))
* **places:** a postcode or a road beside a Land's name asks for no town ([8a8ba0f](https://github.com/mavrovde/viafrei-mcp/commit/8a8ba0f410d97088433f75e05b236d7d778b977e))
* **places:** the town named beside a street wins ([d6de78c](https://github.com/mavrovde/viafrei-mcp/commit/d6de78cc67f5acf584e76834210b57136218cedf))
* **roads:** a work's sections are told once, closed lanes are named ([7a34ab9](https://github.com/mavrovde/viafrei-mcp/commit/7a34ab990e4277b39354607440e0f0d5f342ab03))
* the nightly report is built again, and a 410 of the API is told as not found ([597bfe8](https://github.com/mavrovde/viafrei-mcp/commit/597bfe87ebaeb600df9ef0cb8d4beed411e929c6))
* the town beside a street wins, a roadwork's sections are told once ([22520b3](https://github.com/mavrovde/viafrei-mcp/commit/22520b3926aa17d5b9a6018bda834d46af393306))
* **usage:** the list of methods is built with the ledger, not when the module is loaded ([3fbb087](https://github.com/mavrovde/viafrei-mcp/commit/3fbb087c4e4de1096ac46edaea460d5fdc1b1e4b)), closes [#407](https://github.com/mavrovde/viafrei-mcp/issues/407)


### Changed

* **places:** the street and centre words stand in functions, not in tables made at start ([ee8b64f](https://github.com/mavrovde/viafrei-mcp/commit/ee8b64f7caf0ff893717aa6989fd43cabd2a97e4))


### Documentation

* **mutation:** what the nightly run judges and who starts it ([7254848](https://github.com/mavrovde/viafrei-mcp/commit/72548489d826013a64f17e6e17a302ed978da2ca))


### Build and CI

* **mutation:** a release needs a recent night that ended, and a cancelled night is told of ([9ef6b64](https://github.com/mavrovde/viafrei-mcp/commit/9ef6b6487d4495134394ba093e02efa740d8d09d))
* **mutation:** every mutant once a night, no longer after a release ([cefdbbc](https://github.com/mavrovde/viafrei-mcp/commit/cefdbbcafa229b68ae410f62fa813c35ec750f13))
* **mutation:** no release over the open issue of a red night; the nights further apart ([eb93be6](https://github.com/mavrovde/viafrei-mcp/commit/eb93be68f84d40412c1087c751c4cce5bc4dc88f))
* only our own nightly runs count ([8369f30](https://github.com/mavrovde/viafrei-mcp/commit/8369f30673027ae5bb96cacde7c18224e473c69e))
* only our own nightly runs count, and shellcheck is clean ([c410618](https://github.com/mavrovde/viafrei-mcp/commit/c4106188d96a623b2e8e14003005dcf843139f15))
* smaller shards for the nightly mutation run ([#407](https://github.com/mavrovde/viafrei-mcp/issues/407)) ([1420b2e](https://github.com/mavrovde/viafrei-mcp/commit/1420b2e2d3db920b8d3f706c70e6ea75f9858ca5))
* the full mutation run goes every night, not at the release ([f159e99](https://github.com/mavrovde/viafrei-mcp/commit/f159e9999d32647f3680e70155906deeba989658))

## [2.20.0](https://github.com/mavrovde/viafrei-mcp/compare/v2.19.0...v2.20.0) (2026-12-25)


### Added

* limits at road works, every charging fee, and the next page of speed checks ([e00b10e](https://github.com/mavrovde/viafrei-mcp/commit/e00b10e656fc43595c985e54b4be63e6933c35a4))


### Fixed

* a closure still to come says its start once; a message's closure begun since the read joins the messages' count ([a9b751d](https://github.com/mavrovde/viafrei-mcp/commit/a9b751d1cb308d7c6af85bed64b241a4398b6eb2))
* further charging fees are said beside every price, and a closure just begun is counted once ([b4b390f](https://github.com/mavrovde/viafrei-mcp/commit/b4b390f1d09dc793da8f852b90c27be3a7f34163))
* planned works are said as planned, a closure begun since the read is red, and silence is no "no limit" ([8c709d4](https://github.com/mavrovde/viafrei-mcp/commit/8c709d48e06b13c83aa4201b991e5ffa71f7e358))
* say that further charging fees exist; count a closure that has just begun once ([5585683](https://github.com/mavrovde/viafrei-mcp/commit/558568302902380229feb47e8ffdd0a477a6e287))

## [2.19.0](https://github.com/mavrovde/viafrei-mcp/compare/v2.18.1...v2.19.0) (2026-12-25)


### Added

* speed checks with counts, reason and office; loading bays; the phase of works (API 2.26.0) ([23d0b04](https://github.com/mavrovde/viafrei-mcp/commit/23d0b049d354da2d26a9b582d7317da0b57dafa9))
* what a speed check is for, a loading bay's rules, and the time of a road work's phase ([9dfc580](https://github.com/mavrovde/viafrei-mcp/commit/9dfc5809be4c3f2ea9c5e04766c3b3c3a3151e1f))


### Fixed

* a phase of works is judged by the clock, and two phases of one work stay two entries ([2610af5](https://github.com/mavrovde/viafrei-mcp/commit/2610af5a9cac0055c82f399f8174dd5a7839f1e8))
* a phase read as in force stands until the whole works end ([7cf3428](https://github.com/mavrovde/viafrei-mcp/commit/7cf342878cd253cbb60e7a3a1b75fe5cedc3ae41))
* **ci:** a test file that makes a table static fails the pull request ([cd7cba1](https://github.com/mavrovde/viafrei-mcp/commit/cd7cba1705478751bb42dcb259bb087f6b2013d4))
* **ci:** the bound on static mutants is judged in the pull request, and the weather test keeps to it ([e709ea0](https://github.com/mavrovde/viafrei-mcp/commit/e709ea0f43ad8043f131c3ff7d9fd423637a0839))

## [2.18.1](https://github.com/mavrovde/viafrei-mcp/compare/v2.18.0...v2.18.1) (2026-12-25)


### Fixed

* weather warnings name their event in every answer language ([8c45f42](https://github.com/mavrovde/viafrei-mcp/commit/8c45f42d27731b767a612c59a00626db76e48855))
* weather warnings name their event in every answer language ([d52e193](https://github.com/mavrovde/viafrei-mcp/commit/d52e193ae1bfaf0c36ae22b41452fcdfce27b536))

## [2.18.0](https://github.com/mavrovde/viafrei-mcp/compare/v2.17.0...v2.18.0) (2026-12-25)


### Added

* city lists by name, from motorhome places to taxi ranks, and route recommendations as the publisher's own ([7c30c84](https://github.com/mavrovde/viafrei-mcp/commit/7c30c84fd6ceb696e5c4982b83ea611bed68dd6b))
* **places:** the lists cities publish themselves are named and answered where a person asks ([4c3c017](https://github.com/mavrovde/viafrei-mcp/commit/4c3c0178b58221bb7898e1c48f329d61a3b2c6ec))


### Fixed

* **ci:** a release judges the mutants of its change alone, and no mutation shard outlives its job ([725effc](https://github.com/mavrovde/viafrei-mcp/commit/725effc76c283dcca23a0cc559438075c80e292c))
* **ci:** a release judges the mutants of its change alone, and the next release waits for the full run ([7e471bb](https://github.com/mavrovde/viafrei-mcp/commit/7e471bbbdfe412b72e21a500a633a6c085f93fee))
* **ci:** a release waits for the full mutation run of every release before it that asked for one ([58ef39b](https://github.com/mavrovde/viafrei-mcp/commit/58ef39bd7573a7935a8b6afb866f6495c8315a5a))
* **tools:** an empty city list says how far it was searched, and that radius_km does not widen it ([0f8a681](https://github.com/mavrovde/viafrei-mcp/commit/0f8a681100a3bf35165833498e32e16065b490c0))
* **tools:** find_parking keeps the motorhome places and bicycle parking of the parking read ([9d40db3](https://github.com/mavrovde/viafrei-mcp/commit/9d40db30e2eee9d33d2ccf4e0ed326802ce2a5a1))

## [2.17.0](https://github.com/mavrovde/viafrei-mcp/compare/v2.16.1...v2.17.0) (2026-12-25)


### Added

* **catalogue:** city traffic and the parking forecast are named where they are asked ([aeae09e](https://github.com/mavrovde/viafrei-mcp/commit/aeae09eba3b000ef515e87e7eb84c8184a63876f))
* measured city traffic and the publisher's parking forecast in answers ([bf498c0](https://github.com/mavrovde/viafrei-mcp/commit/bf498c0f7f6c0be643a5280d074aeb25c9becd74))
* road works and lifts answered in the reader's language, with the German beside ([b4c906c](https://github.com/mavrovde/viafrei-mcp/commit/b4c906c8d726326ec20476cd33798523340ff7d7))
* **roads:** a city's measured traffic, and a car park's forecast by its publisher ([16c9a81](https://github.com/mavrovde/viafrei-mcp/commit/16c9a81e6b6616a213517172ac82c6e3c65771b8))


### Fixed

* **ci:** the script tests need no package of the server ([d1e1f76](https://github.com/mavrovde/viafrei-mcp/commit/d1e1f76f8979843018df2097ec69ef46034ac498))
* **parking:** coach places and bays say the day they were read, not a date of the data ([fe585f3](https://github.com/mavrovde/viafrei-mcp/commit/fe585f3706430af2444ac843189bb4a1edab7294))
* **road-status:** beside a measured jam, "no jam" is said of the traffic messages only ([7149d46](https://github.com/mavrovde/viafrei-mcp/commit/7149d46c34748f5f97b0a3f4cef261c73f3a0b5d))
* **roads:** a Land is looked up as a place only where it is a town ([31ad201](https://github.com/mavrovde/viafrei-mcp/commit/31ad201066cb00742135096238ada471a152aa2d))
* **roads:** a motorway asked by its number, and lifts, are said in the language asked ([e25f943](https://github.com/mavrovde/viafrei-mcp/commit/e25f9439c1d8a11cb111fc87e8aed1759a818184))
* **roads:** publishers' messages are said in the reader's language ([a86e768](https://github.com/mavrovde/viafrei-mcp/commit/a86e768992d9be3f6609f9de179e4493f6576803))
* **roads:** the roadworks list as data says what it leaves out ([4a92ed7](https://github.com/mavrovde/viafrei-mcp/commit/4a92ed7dd0ca1be81b83d4581a8b1b229c5d5d82))


### Build and CI

* a change cannot lower its own mutation bar, and a run that scored nothing is refused ([7ea8bb3](https://github.com/mavrovde/viafrei-mcp/commit/7ea8bb3badb041683de0a08bda4245f79820d7e7))
* one test run per tree, a release judges its own change, amd64 only ([c453786](https://github.com/mavrovde/viafrei-mcp/commit/c453786a1ad17214ba28893326e7c86e86157ed8))
* one test run per tree, a release judges the mutants of its change, amd64 only ([4a9d90d](https://github.com/mavrovde/viafrei-mcp/commit/4a9d90d0ca9ebaf18dac0f38bb8efc4d22b25484))

## [2.16.1](https://github.com/mavrovde/viafrei-mcp/compare/v2.16.0...v2.16.1) (2026-12-24)


### Fixed

* **parking:** ask about the terms also where every site is behind them ([0d36951](https://github.com/mavrovde/viafrei-mcp/commit/0d369519e4741ef91f636f6629661ce9b7cf3688))
* **parking:** bays with their times and rules, the terms question on an empty road, viafrei@latest ([d011460](https://github.com/mavrovde/viafrei-mcp/commit/d011460f01fd67b30c379355427f15d6fc79fdfe))
* **parking:** coach places, street bays and loading bays say when their source last published them ([12cec6f](https://github.com/mavrovde/viafrei-mcp/commit/12cec6f1145085076f0571cba606685f6d37f927))
* **parking:** loading bays, coach places and street bays say the times their publisher states ([ffcebb4](https://github.com/mavrovde/viafrei-mcp/commit/ffcebb469237ebd49877aa278e0943c0c1a21f9b))
* **parking:** street bays say what their list leaves out, and times read as times ([067bdde](https://github.com/mavrovde/viafrei-mcp/commit/067bdde552fbe98e8a4ee05eba33426bb3fdd4c1))


### Documentation

* every setup example asks for viafrei@latest ([810dece](https://github.com/mavrovde/viafrei-mcp/commit/810decec6cf4642247fe65a244f9321bacbf49a8))


### Build and CI

* **mutation:** the weights re-measured in the 2.16.0 release run, dealt over 45 shards ([c798ec4](https://github.com/mavrovde/viafrei-mcp/commit/c798ec4c21afec4f92eafc843e1c47b4c1fb1f55))

## [2.16.0](https://github.com/mavrovde/viafrei-mcp/compare/v2.15.0...v2.16.0) (2026-12-24)


### Added

* **parking:** coach places, on-street bays and loading bays in find_parking's structured part ([855ea4a](https://github.com/mavrovde/viafrei-mcp/commit/855ea4a2d88141ad049ddadee37557b816aa22a2))
* **parking:** how full the lorry parks are, after a plain yes in the conversation or in your own connection's settings ([777c3a2](https://github.com/mavrovde/viafrei-mcp/commit/777c3a2330de249c4f09e3960439d87f39f8e42f))
* **parking:** how full the lorry parks are, after a plain yes in the conversation or in your own connection's settings ([5f9efc0](https://github.com/mavrovde/viafrei-mcp/commit/5f9efc0634fa37d4179ca53d9c3f5436defcfc4c))

## [2.15.0](https://github.com/mavrovde/viafrei-mcp/compare/v2.14.1...v2.15.0) (2026-12-23)


### Added

* answers name every source from the API, and say more about coaches, parking and streets ([dd54eee](https://github.com/mavrovde/viafrei-mcp/commit/dd54eee23b825de6962cd8bf2b5b5a3b2ff0a307))
* **departures:** long-distance coaches beside the stops, their operators as the API names them ([837d169](https://github.com/mavrovde/viafrei-mcp/commit/837d169c7fc9de30ba76d4367176c26b2267c5d1))
* **parking:** coach places, on-street bays and loading bays in the answer ([d80175a](https://github.com/mavrovde/viafrei-mcp/commit/d80175aa6338facc6bf3fd17d1207870e501e342))
* **roads:** a street asked after is named first among the streets with winter service, or said not to be among them ([846ddb8](https://github.com/mavrovde/viafrei-mcp/commit/846ddb8ca6538e46845768d6ae892d6c5b9026ac))
* **sources:** the server lists no source; it knows them from the API's answers ([93b9ff0](https://github.com/mavrovde/viafrei-mcp/commit/93b9ff010d5b811ba6432057acff4769dc7992c8))
* **speed:** a town's street list without points is in the answer ([cb72a2a](https://github.com/mavrovde/viafrei-mcp/commit/cb72a2a8caa69869a57b6c6d3011bc4193853ef3))


### Fixed

* **catalogue:** a weather forecast is asked of no tool, a street's clearing of check_road_status ([3ba6416](https://github.com/mavrovde/viafrei-mcp/commit/3ba6416028b1733118cd50ec90ce90e4fdfeb7d9))
* **mutation:** five word tables of handlers.ts are built per call; static mutants are counted on every pull request ([7d9e875](https://github.com/mavrovde/viafrei-mcp/commit/7d9e875c7e9462e30dfa9bfb6bf3d92102c9bdbc))
* **sources:** a malformed list of sources never replaces the last good one; optional reads are capped ([86b6377](https://github.com/mavrovde/viafrei-mcp/commit/86b63774dbbdb0e7e00fa7adcd3eac98bdf5e2f6))
* **weather:** a DWD warning in our words is credited as our summary, everywhere ([5816ad5](https://github.com/mavrovde/viafrei-mcp/commit/5816ad568d6c37326d3455636de3317fd10e3974))


### Build and CI

* **sources:** a source's id or name in the code fails the build ([924ceda](https://github.com/mavrovde/viafrei-mcp/commit/924ceda398517c98a082046c9a6fe3d252ddfe53))

## [2.14.1](https://github.com/mavrovde/viafrei-mcp/compare/v2.14.0...v2.14.1) (2026-12-23)


### Fixed

* **roads:** an answer about a place reads a radius that fits it, and says it ([177ba0d](https://github.com/mavrovde/viafrei-mcp/commit/177ba0d72c4b44f5d6c15f90deb93d1f93317d6c))
* **roads:** around a place every page is read, so the nearest work is never cut away ([4e26169](https://github.com/mavrovde/viafrei-mcp/commit/4e2616927e7603f45f66502f0ef972b5cb13cb41))
* **roads:** search a reach that fits the place, and say how far every answer looked ([8df7020](https://github.com/mavrovde/viafrei-mcp/commit/8df70208599b3b9341a0e6ebed3849a62ab6a48b))

## [2.14.0](https://github.com/mavrovde/viafrei-mcp/compare/v2.13.0...v2.14.0) (2026-12-23)


### Added

* **charging:** a charging site says when its own data was published ([00e417b](https://github.com/mavrovde/viafrei-mcp/commit/00e417bc8abce9a2aedf1ea10bb6e9486b735878))
* **charging:** say when a site's own data was published ([1eec11e](https://github.com/mavrovde/viafrei-mcp/commit/1eec11e25ea9931b0fc6ab91fe133d31cc65388c))


### Fixed

* **charging:** a filtered answer's live status says its own time ([ad3e909](https://github.com/mavrovde/viafrei-mcp/commit/ad3e9093c60d0a960c559eca47066eec6d939ea1))

## [2.13.0](https://github.com/mavrovde/viafrei-mcp/compare/v2.12.4...v2.13.0) (2026-12-23)


### Added

* name what a town, a station or a Land does not publish ([1e38b2c](https://github.com/mavrovde/viafrei-mcp/commit/1e38b2caa905f386d7364d73b1af3994c934390e))

## [2.12.4](https://github.com/mavrovde/viafrei-mcp/compare/v2.12.3...v2.12.4) (2026-12-22)


### Fixed

* **roads:** a part-read board, a shared row's credits, the oldest source's time and the API's danger rule ([564063d](https://github.com/mavrovde/viafrei-mcp/commit/564063d2792e1565f3932c4775d2d3c34b75931d))
* **roads:** a road asked with a Land or a place is read to the end, its lamp and credits its own ([e600814](https://github.com/mavrovde/viafrei-mcp/commit/e600814bb3dabbf5e5946658e828f00e80ec7933))
* **roads:** a road asked with a Land or a place is read to the end, its lamp and credits its own ([f6dbfa7](https://github.com/mavrovde/viafrei-mcp/commit/f6dbfa7659d1e1c7de7d943f52081fff9b378353))
* **roads:** reports near a place and a cut train board are never counted as whole ([f95fd0b](https://github.com/mavrovde/viafrei-mcp/commit/f95fd0b4fc42716a243d74f984fb490f5f0e4b50))

## [2.12.3](https://github.com/mavrovde/viafrei-mcp/compare/v2.12.2...v2.12.3) (2026-12-22)


### Fixed

* **answers:** the address helper is a function, one static mutant less ([4c1bdc4](https://github.com/mavrovde/viafrei-mcp/commit/4c1bdc4e90965fb3998828e110bc7721efa86a07))
* **answers:** the address helper is a function, one static mutant less ([832e3fc](https://github.com/mavrovde/viafrei-mcp/commit/832e3fcc0d3bc7e7a4197d280e23da90e2a0686c))

## [2.12.2](https://github.com/mavrovde/viafrei-mcp/compare/v2.12.1...v2.12.2) (2026-12-22)


### Fixed

* answers before their credits, closed roads named, police messages whole ([f8c343c](https://github.com/mavrovde/viafrei-mcp/commit/f8c343c6b4c085a5d5c82ae800b3f351f62b0d73))
* **answers:** credits keep each row's licence and whole addresses, long bodies cut between entries ([fb36609](https://github.com/mavrovde/viafrei-mcp/commit/fb36609a3d5df807f3684f9c57c5c8043ceaf60a))
* **answers:** the answer is never cut for its credits, long credits are compact ([ad95c86](https://github.com/mavrovde/viafrei-mcp/commit/ad95c861143fa5b3cf6b6900140bb3e39699bc4b))
* **http:** a POST's headers leave with its first event ([1bb94df](https://github.com/mavrovde/viafrei-mcp/commit/1bb94df4a1470703271c0481e09bd2c27725cd65))
* **roads:** a closed road is said to be closed, and a town names the road classes without a source ([356fc3d](https://github.com/mavrovde/viafrei-mcp/commit/356fc3d93381d8e9d73fcf492b58d6a6b5da699a))
* **roads:** a police message is said whole or in our own words, motorway entries are cut between them ([ed0e0ed](https://github.com/mavrovde/viafrei-mcp/commit/ed0e0ed1e2fbe0fb66ca9c26db0f97eaa76d76e8))
* **roads:** a police message stands whole up to 400 characters, an entry left out is counted ([8150e70](https://github.com/mavrovde/viafrei-mcp/commit/8150e701cf88ed9ceff00bdabcf4540472b41a07))
* **roads:** closed ramps and planned closures in their own words, gaps generated from the register ([ac43711](https://github.com/mavrovde/viafrei-mcp/commit/ac437111e06181ec1f058ba2a3ba0387dd50905b))


### Documentation

* **contributing:** the leak check reads the whole branch before a push ([94647e3](https://github.com/mavrovde/viafrei-mcp/commit/94647e3d14bc72ee9d586db7e10a1eaa22122470))

## [2.12.1](https://github.com/mavrovde/viafrei-mcp/compare/v2.12.0...v2.12.1) (2026-12-22)


### Fixed

* **image:** the runtime stage installs the fixed busybox from Alpine's repository ([8cf916a](https://github.com/mavrovde/viafrei-mcp/commit/8cf916a7cc9ad136b45014537cdab0e50f949770))
* **image:** the runtime stage installs the fixed busybox from Alpine's repository ([e768df8](https://github.com/mavrovde/viafrei-mcp/commit/e768df8389bfdaccbb1b7e3089690b4aa16be35d))

## [2.12.0](https://github.com/mavrovde/viafrei-mcp/compare/v2.11.9...v2.12.0) (2026-12-22)


### Added

* further accepted Host names, and no empty headline on a road entry ([96c6ace](https://github.com/mavrovde/viafrei-mcp/commit/96c6ace631f018326f454a2d38e15c5a218dc065))
* **http:** MCP_ALLOWED_HOSTS accepts further exact Host names ([79edd2c](https://github.com/mavrovde/viafrei-mcp/commit/79edd2c6fc336d9df5d905c6a06d1dfa65a8e45d))
* **roads:** the structured road events name who worded their headline ([8926ccb](https://github.com/mavrovde/viafrei-mcp/commit/8926ccb8f17a8f002b650c9e41d765730cf8b4c2))


### Fixed

* **roads:** an empty headline is said by its kind, one ViaFrei worded in the answer's language ([af64d22](https://github.com/mavrovde/viafrei-mcp/commit/af64d225c093a8e1e37f277581e907c1a9780164))


### Documentation

* correct the public documents against main ([c425da5](https://github.com/mavrovde/viafrei-mcp/commit/c425da5b762829e8066ae0183c401c62b814bafe))
* correct the public documents against main (server config, self-hosting, contacts) ([a763f42](https://github.com/mavrovde/viafrei-mcp/commit/a763f42ecc03e48be41fcb6512599c576e70229c))

## [2.11.9](https://github.com/mavrovde/viafrei-mcp/compare/v2.11.8...v2.11.9) (2026-12-13)


### Fixed

* **image:** base on node 26.15.0-alpine3.25, which carries the fixed busybox and OpenSSL ([27ba9b2](https://github.com/mavrovde/viafrei-mcp/commit/27ba9b23f1b5f7d31cc5146fc23973fdd8173867))
* **image:** base on node 26.15.0-alpine3.25, which carries the fixed busybox and OpenSSL ([303154a](https://github.com/mavrovde/viafrei-mcp/commit/303154a95145f58ad37b51f83ab82c802457ebdf))

## [2.11.8](https://github.com/mavrovde/viafrei-mcp/compare/v2.11.7...v2.11.8) (2026-12-13)


### Fixed

* **leaks:** historyNumberResidue names the blobs of the 2026-12-02 history rewrite ([a811b84](https://github.com/mavrovde/viafrei-mcp/commit/a811b843f95aed9cd5a873c0818f49a4f48d8fcb))
* **leaks:** historyNumberResidue names the rewritten blobs of the 2026-12-02 history rewrite ([e695c03](https://github.com/mavrovde/viafrei-mcp/commit/e695c03d0821a362798b40fe1f2a1a19573e49ee))
* **parking:** a road's lorry parks are counted from the API's meta.scope, whatever the limit ([80c1e16](https://github.com/mavrovde/viafrei-mcp/commit/80c1e16b300263e86ad0a93aff4efc1f02dcd897))
* **parking:** count a road's lorry parks from the API scope, whatever the limit ([ec99bf3](https://github.com/mavrovde/viafrei-mcp/commit/ec99bf3b7ffda17c8e3e5b177869aedac22163c8))


### Documentation

* **changelog:** note the 2026-12-02 history rewrite that removed third-party data from test fixtures ([6636f5d](https://github.com/mavrovde/viafrei-mcp/commit/6636f5d1b5d511b3c91a2a41f0d4b17b60cc6962))


### Build and CI

* the repository variable SNYK_DISABLED switches Snyk off, weekly and per release ([f01288f](https://github.com/mavrovde/viafrei-mcp/commit/f01288f0cd0da6d095edac107b8e46246303594f))
* the repository variable SNYK_DISABLED switches Snyk off, weekly and per release ([0dd387e](https://github.com/mavrovde/viafrei-mcp/commit/0dd387eb5b65c977d05bcb2dc173a2b8d2c1a15d))

## [2.11.7](https://github.com/mavrovde/viafrei-mcp/compare/v2.11.6...v2.11.7) (2026-12-01)


### Fixed

* **roadworks:** a motorway's sites near a place are read from the road itself ([#289](https://github.com/mavrovde/viafrei-mcp/issues/289)) ([b33ab78](https://github.com/mavrovde/viafrei-mcp/commit/b33ab7825e95ec97d34a95f7fdfb6718acff4d10))
* **roadworks:** a motorway's sites near a place are read from the road itself ([#289](https://github.com/mavrovde/viafrei-mcp/issues/289)) ([885575e](https://github.com/mavrovde/viafrei-mcp/commit/885575edd433797d6b2ab897be6fc2fbe6b5d2a9))
* **roadworks:** the none-near floor says what the road reads know ([#289](https://github.com/mavrovde/viafrei-mcp/issues/289), review) ([0e8ad83](https://github.com/mavrovde/viafrei-mcp/commit/0e8ad832dfdc9888b7b00e1a7a59c1b6d270ffd6))

## [2.11.6](https://github.com/mavrovde/viafrei-mcp/compare/v2.11.5...v2.11.6) (2026-12-01)


### Fixed

* **server:** a Land's count line keeps the full closures the lamp reads as the carriageway's ([#289](https://github.com/mavrovde/viafrei-mcp/issues/289) AC 5) ([9984f65](https://github.com/mavrovde/viafrei-mcp/commit/9984f65cdd5b81c1922c2a8c6867e31c00fc9089))
* **server:** a Land's count line moves to the ramps only what the closures the lamp reads as the carriageway's leave of the full closures ([#289](https://github.com/mavrovde/viafrei-mcp/issues/289) AC 5) ([4c1a83b](https://github.com/mavrovde/viafrei-mcp/commit/4c1a83b6653d6251904a869646d170298f8b98ff))

## [2.11.5](https://github.com/mavrovde/viafrei-mcp/compare/v2.11.4...v2.11.5) (2026-12-01)


### Chores

* cut 2.11.5 with cross-spawn 7.1.2, since 2.11.4's image refused CVE-2026-137199 at the Trivy gate ([9db8d67](https://github.com/mavrovde/viafrei-mcp/commit/9db8d67280956f52aa20f636feb8c22aa2a84b7c))

## [2.11.4](https://github.com/mavrovde/viafrei-mcp/compare/v2.11.3...v2.11.4) (2026-12-01)


### Chores

* re-cut the release as 2.11.4, since 2.11.3's run refused at the static-mutant bound ([fa30c38](https://github.com/mavrovde/viafrei-mcp/commit/fa30c387ffc462fcd4efd30e5e2b87e923306141))

## [2.11.3](https://github.com/mavrovde/viafrei-mcp/compare/v2.11.2...v2.11.3) (2026-12-01)


### Fixed

* **server:** a Land's answer counts its closures, ramp closures and narrowings below the jam line ([#289](https://github.com/mavrovde/viafrei-mcp/issues/289) AC 5) ([8b9fed5](https://github.com/mavrovde/viafrei-mcp/commit/8b9fed5db095ca897b0c4489f91a870001ea84ac))
* **server:** a Land's answer counts its closures, ramp closures and narrowings below the jam line ([#289](https://github.com/mavrovde/viafrei-mcp/issues/289) AC 5) ([954e08e](https://github.com/mavrovde/viafrei-mcp/commit/954e08eb357893bedcdff5bbcfb78b3bb96e9bd1))
* **server:** a ramp named with a bracketed direction and no colon is a ramp, not the road's full closure ([#289](https://github.com/mavrovde/viafrei-mcp/issues/289)) ([ee453a4](https://github.com/mavrovde/viafrei-mcp/commit/ee453a449634bae1703a172a4a87222e5323db39))
* **server:** a ramp named with a bracketed direction is a ramp, not the road's full closure ([#289](https://github.com/mavrovde/viafrei-mcp/issues/289)) ([2b7f3d6](https://github.com/mavrovde/viafrei-mcp/commit/2b7f3d68405d2b4f927c5ff066c9a13aec1e74db))
* **server:** each tool's place words are built alone, so the release's mutation shard 2 no longer times out ([c204867](https://github.com/mavrovde/viafrei-mcp/commit/c204867e1149c4be1f6de9d09cb7c49490ce4df9))
* **server:** each tool's place words are built alone, so the release's mutation shard 2 no longer times out ([4ea6697](https://github.com/mavrovde/viafrei-mcp/commit/4ea6697987857facd47fd4616a80007983c749d5))
* **server:** modes asked at a stop's name are read from a stop beside it when the first has none ([#296](https://github.com/mavrovde/viafrei-mcp/issues/296) Q90) ([3e775d2](https://github.com/mavrovde/viafrei-mcp/commit/3e775d2c78f72b0fd467a9263a85eeb55825ea84))
* **server:** modes asked at a stop's name are read from a stop beside it when the first has none ([#296](https://github.com/mavrovde/viafrei-mcp/issues/296) Q90) ([a810c72](https://github.com/mavrovde/viafrei-mcp/commit/a810c72bd64a4919fcc14d39ebd8ed7bcc42cdc9))
* **server:** the Land count line counts a closure the text names a ramp as a ramp, and says planned ones are in it (review) ([ea621ba](https://github.com/mavrovde/viafrei-mcp/commit/ea621ba891bcd5bb58f21f88fde01b59a1eb10b6))

## [2.11.2](https://github.com/mavrovde/viafrei-mcp/compare/v2.11.1...v2.11.2) (2026-12-01)


### Fixed

* **server:** validate.ts inside its static-mutant bound (v2.11.1 release gather) ([91bf3c9](https://github.com/mavrovde/viafrei-mcp/commit/91bf3c93fb8cfbb23718239d02bccc45ea15a93a))
* **server:** validate.ts keeps its calendar-day strings in the function, inside the static-mutant bound ([f02e144](https://github.com/mavrovde/viafrei-mcp/commit/f02e144123cbe4bec239d36c45f321f35f6a3241))

## [2.11.1](https://github.com/mavrovde/viafrei-mcp/compare/v2.11.0...v2.11.1) (2026-12-01)


### Fixed

* **test:** clock-dependent tests run on fixed clocks (v2.11.0 release failed) ([994a692](https://github.com/mavrovde/viafrei-mcp/commit/994a692fd69c59725edb0222a67dcaa4dbf47b6b))
* **test:** the Land closure test runs on its rows' clock, not the wall clock ([2d50a75](https://github.com/mavrovde/viafrei-mcp/commit/2d50a75926d54bf5568e4116a5e3a12f5c7532ef))
* **test:** the roadworks row tests run on a fixed clock inside their rows' windows (review) ([f4b9b4d](https://github.com/mavrovde/viafrei-mcp/commit/f4b9b4d296f4fc1ca632b2e47d55d40715a92648))

## [2.11.0](https://github.com/mavrovde/viafrei-mcp/compare/v2.10.5...v2.11.0) (2026-11-30)


### Added

* **server:** mcp.viafrei.de serves its own robots.txt ([2e1d10c](https://github.com/mavrovde/viafrei-mcp/commit/2e1d10c651436d13b5b0f8068119de09d9b5f80a))
* **server:** mcp.viafrei.de serves its own robots.txt ([65837a8](https://github.com/mavrovde/viafrei-mcp/commit/65837a8fa85d6606235063c35e68cbbbc13dadab))


### Fixed

* **fuel:** a refresh the API refuses is logged at warn with its problem code ([d2d8d0e](https://github.com/mavrovde/viafrei-mcp/commit/d2d8d0ec747d57b3e8341a4c79b075a51b55055f))
* **fuel:** a refused or failed price refresh is logged at warn, never silent ([939c783](https://github.com/mavrovde/viafrei-mcp/commit/939c783af9674888d0765b6d5b25fb001cfdcb88))
* **fuel:** the refresh warn covers a failed read; the mutation weights carry fuel.ts's moved pieces ([21c07ab](https://github.com/mavrovde/viafrei-mcp/commit/21c07ab18a651f6552934236779b50cd3dbf3a52))
* prod defects of 2.10.5 - a line alone, ramp closures, pharmacy and cash machine, one input check per process ([c46d9de](https://github.com/mavrovde/viafrei-mcp/commit/c46d9dee744221a8feca952c7eb17a96cb48fffe))
* **server:** build the catalogue's input check once, not once per session ([3ffb1c3](https://github.com/mavrovde/viafrei-mcp/commit/3ffb1c3625d5e47540c5a2eaad53919bf9d56d20))
* **server:** the mutation weights carry validate.ts's grown input check ([310bf25](https://github.com/mavrovde/viafrei-mcp/commit/310bf25a108573a29699fd888042ac51f28f4283))
* **server:** the server runs on API 2.1.4, whose contract takes the pharmacy and cash_machine needs ([2f88e79](https://github.com/mavrovde/viafrei-mcp/commit/2f88e79d196863f941e3b05149f4be2a503d088a))
* **tools:** a closed junction ramp never turns a motorway's headline red as a full closure ([3cf2cc6](https://github.com/mavrovde/viafrei-mcp/commit/3cf2cc6994e5274728d4a333b1259e4a4f371e23))
* **tools:** a line asked alone says its punctuality is not available and offers the region's figures; its Stand is the read time ([299931a](https://github.com/mavrovde/viafrei-mcp/commit/299931af1ceaa43431e522da330e995c1a56b61a))
* **tools:** find_nearby asks pharmacy and cash_machine as kinds of their own ([f869120](https://github.com/mavrovde/viafrei-mcp/commit/f869120f596c942b66fad1c14f3a463dc88a0081))
* **tools:** the publisher's first location statement decides a closure's scope; a carriageway section naming its end's exit stays red ([d466781](https://github.com/mavrovde/viafrei-mcp/commit/d4667818de6ff1574578e5794578fcc81e0e0714))

## [2.10.5](https://github.com/mavrovde/viafrei-mcp/compare/v2.10.4...v2.10.5) (2026-11-30)


### Fixed

* **tools:** Kreis wordings resolve, roads beside a place, everyday places structured, roadworks exact total, namesakes with Kreis and Land ([7261896](https://github.com/mavrovde/viafrei-mcp/commit/7261896bb9ee02fe7a13f54c579ebd8ce5d86239))
* **tools:** prod defects of 2.10.4 - Kreis wordings, roads beside a place, everyday places, roadworks total, namesakes' Kreis and Land, no false transit window ([6d51edb](https://github.com/mavrovde/viafrei-mcp/commit/6d51edbb05a87ff3ee00b83effc974d8d5f143fa))
* **tools:** review - a failed location read keeps its namesake, a kreisfreie Stadt is told by its key, a keyless row's twin only under the same name ([9588eeb](https://github.com/mavrovde/viafrei-mcp/commit/9588eeb2ee10ae2a8791e5d2afe88cc595eee35a))
* **transit:** no punctuality read says no window; window_min is said to bound neither the late share nor the trend ([bdf40b9](https://github.com/mavrovde/viafrei-mcp/commit/bdf40b950b63e1aa65701d21a2f8b7ca317f45cd))

## [2.10.4](https://github.com/mavrovde/viafrei-mcp/compare/v2.10.3...v2.10.4) (2026-11-30)


### Fixed

* **mutation:** shard 26 ends inside its 20 minutes again; the count words build per call, the weights are re-measured ([23265fb](https://github.com/mavrovde/viafrei-mcp/commit/23265fb7cac31cc99f828559299d38a5382da2fd))
* **mutation:** the count words are built per call, the weights re-measured, 35 shards; a module-level table of functions counts as static ([c50ba9b](https://github.com/mavrovde/viafrei-mcp/commit/c50ba9b7405f2f455f15ecfdab450758fb984833))
* **mutation:** the weights' _about states the by-hand split, handlers.ts's moved pieces carry their measure, the as-const exemption is pinned (review of 9c5da7f) ([3bb6abb](https://github.com/mavrovde/viafrei-mcp/commit/3bb6abbe4cca900b420f546ac61914ae01828c3e))

## [2.10.3](https://github.com/mavrovde/viafrei-mcp/compare/v2.10.2...v2.10.3) (2026-11-30)


### Fixed

* **transit:** a window without a reliable share says so, and its trend is unknown ([#270](https://github.com/mavrovde/viafrei-mcp/issues/270) review) ([cfeeba2](https://github.com/mavrovde/viafrei-mcp/commit/cfeeba2b6c860e95ecc560ee3bb23bc2781ebb13))
* **transit:** check_transit_disruption says the late threshold and the trend again ([#270](https://github.com/mavrovde/viafrei-mcp/issues/270)) ([a8d8791](https://github.com/mavrovde/viafrei-mcp/commit/a8d879124d589883ce01279ec9968f55582fea20))
* **transit:** check_transit_disruption says the late threshold, the trend and a thin share again ([#270](https://github.com/mavrovde/viafrei-mcp/issues/270)); eval corpus decisions ([#296](https://github.com/mavrovde/viafrei-mcp/issues/296)) ([f3b9391](https://github.com/mavrovde/viafrei-mcp/commit/f3b939140208209dba5cfad0018a1af25e476011))

## [2.10.2](https://github.com/mavrovde/viafrei-mcp/compare/v2.10.1...v2.10.2) (2026-11-30)


### Fixed

* **driving-rules:** the four language tables are built in functions, so driving-rules.ts stays within its static bound ([5bb1f23](https://github.com/mavrovde/viafrei-mcp/commit/5bb1f236c4fa967f9bd744a5521d470baa12d7bc))
* **driving-rules:** the four language tables are built in functions, so driving-rules.ts stays within its static bound ([3438915](https://github.com/mavrovde/viafrei-mcp/commit/34389153250e6ac0bf28a233dbb3ae4e21781361))
* **mutation:** driving-rules.ts's moved pieces carry their seconds pro-rata by syntax weight ([ed10ca8](https://github.com/mavrovde/viafrei-mcp/commit/ed10ca8e55dece7a83d3f8457bad60ffa5485b1f))

## [2.10.1](https://github.com/mavrovde/viafrei-mcp/compare/v2.10.0...v2.10.1) (2026-11-30)


### Fixed

* **prompts:** the language enum and names are no module-level tables, so prompts/types.ts stays within its static bound ([5a1e3b6](https://github.com/mavrovde/viafrei-mcp/commit/5a1e3b6322a7dbf82957d97b981fe41c13bc427b))
* **prompts:** the language enum and names are no module-level tables, so prompts/types.ts stays within its static bound ([0f15371](https://github.com/mavrovde/viafrei-mcp/commit/0f15371043d30ae4923a45a8a6c6fa11c12dd7f7))

## [2.10.0](https://github.com/mavrovde/viafrei-mcp/compare/v2.9.0...v2.10.0) (2026-11-30)


### Added

* **server:** answers in seven languages: de, en, ru, bg, uk, ro, tr ([ae39a51](https://github.com/mavrovde/viafrei-mcp/commit/ae39a51fe9e09091daedeb075bf84dbd9dcf3e0b))
* **server:** answers in seven languages: de, en, ru, bg, uk, ro, tr ([c59e2a8](https://github.com/mavrovde/viafrei-mcp/commit/c59e2a8f4a84ebb8b199247425e477c0cd7b8ca6))

## [2.9.0](https://github.com/mavrovde/viafrei-mcp/compare/v2.8.2...v2.9.0) (2026-11-30)


### Added

* **server:** the server runs on API 2.1.1; a place asked with its Land is read in that Land ([#291](https://github.com/mavrovde/viafrei-mcp/issues/291)) ([0e3dd31](https://github.com/mavrovde/viafrei-mcp/commit/0e3dd318dda6524e5e65143ed4c174df5fa75384))


### Fixed

* **nearby:** an everyday need says the nearest N of M within its radius ([#294](https://github.com/mavrovde/viafrei-mcp/issues/294)) ([0dd0498](https://github.com/mavrovde/viafrei-mcp/commit/0dd04982c061beec0355a788cac6f7249732c7d7))
* **places:** a bare shared name is asked about, the towns going on from it read too; one far larger is meant ([#291](https://github.com/mavrovde/viafrei-mcp/issues/291)) ([d4d3fac](https://github.com/mavrovde/viafrei-mcp/commit/d4d3fac2f17a92d5f5a45080e10de07d4da3170d))
* **roads:** a place's road entries say their street, or "place not given" ([#290](https://github.com/mavrovde/viafrei-mcp/issues/290)) ([70fdfa1](https://github.com/mavrovde/viafrei-mcp/commit/70fdfa110365cde2e27b21be26fcdbe4f01b0c29))
* **roads:** check_autobahn_traffic's structured events come in its text's order ([#289](https://github.com/mavrovde/viafrei-mcp/issues/289)) ([2c439fd](https://github.com/mavrovde/viafrei-mcp/commit/2c439fd87839217b952f811bb4e3317ed0386655))
* **roads:** the red lamp names its closure in force, entries ordered by what holds traffic now, a counted jam's place said, a Land's roads beyond it counted, a road's sites near the asked place first ([#289](https://github.com/mavrovde/viafrei-mcp/issues/289)) ([103cef4](https://github.com/mavrovde/viafrei-mcp/commit/103cef4ec9d363c62116fc0ecebc287024d497a0))
* **server:** answer quality, structured results and register ids ([#289](https://github.com/mavrovde/viafrei-mcp/issues/289), [#290](https://github.com/mavrovde/viafrei-mcp/issues/290), [#291](https://github.com/mavrovde/viafrei-mcp/issues/291), [#294](https://github.com/mavrovde/viafrei-mcp/issues/294)) ([7a69a06](https://github.com/mavrovde/viafrei-mcp/commit/7a69a0662a19f3dbf07ce19974c9fd8ed6eaaed9))
* **server:** the answers viafrei.de's example cards read carry structuredContent and the register's source ids ([402b705](https://github.com/mavrovde/viafrei-mcp/commit/402b705e8e2b4721660280c657033e943a3c4791))
* **server:** the review round: the structured figures count the rows the text reads ([#289](https://github.com/mavrovde/viafrei-mcp/issues/289), [#290](https://github.com/mavrovde/viafrei-mcp/issues/290), [#291](https://github.com/mavrovde/viafrei-mcp/issues/291)) ([40f4b58](https://github.com/mavrovde/viafrei-mcp/commit/40f4b5805f6cd4062ea77e213fe59f832a58b21b))


### Documentation

* **catalogue:** find_roadworks_ahead's place says the road-and-place read ([#289](https://github.com/mavrovde/viafrei-mcp/issues/289), [#290](https://github.com/mavrovde/viafrei-mcp/issues/290)) ([70a8e77](https://github.com/mavrovde/viafrei-mcp/commit/70a8e773325b2283d56370740d318c84de233a7c))
* **contributing:** the mutation run's shard count is 27 in the paragraph that names it twice ([f3c6ca7](https://github.com/mavrovde/viafrei-mcp/commit/f3c6ca7896a6d481ab2fff64afac6879892f4d2c))
* structuredContent carries the figures; _meta.sources holds the API's families, _meta.registerSources the register's ids ([129b012](https://github.com/mavrovde/viafrei-mcp/commit/129b01297d2a1860971794aa001e51ed9a798d6c))


### Build and CI

* **mutation:** 27 shards, the fewest that deal every shard within 10 minutes ([cdb18ac](https://github.com/mavrovde/viafrei-mcp/commit/cdb18acff47d9375affebdc1e9240de5cc6ea465))
* server.json is stamped by every release and gated, one file instead of two ([#243](https://github.com/mavrovde/viafrei-mcp/issues/243)) ([7728833](https://github.com/mavrovde/viafrei-mcp/commit/77288330cc5eab34b3f5e5f0ce17b0def27e7fe8))

## [2.8.2](https://github.com/mavrovde/viafrei-mcp/compare/v2.8.1...v2.8.2) (2026-11-29)


### Fixed

* the status table opens its shared session inside a case, so app.ts's initialize path is no static mutant ([726c87f](https://github.com/mavrovde/viafrei-mcp/commit/726c87f5c8a01cccae5ad7692351fd84bce3919b))
* the transport status table opens its live session inside a test (static mutants) ([0484b40](https://github.com/mavrovde/viafrei-mcp/commit/0484b40a1e2a8d0525f61f9b6669531fb687216d))

## [2.8.1](https://github.com/mavrovde/viafrei-mcp/compare/v2.8.0...v2.8.1) (2026-11-29)


### Fixed

* the release mutation stage fits its shards (RefreshBudget test, 26 shards) ([5285ed0](https://github.com/mavrovde/viafrei-mcp/commit/5285ed0ade4a368cb60a3752b1192cdd18c48573))


### Documentation

* the mutation run's docs and comments say 26 shards and the two-wave wait ([b9909ae](https://github.com/mavrovde/viafrei-mcp/commit/b9909ae1551b354cba5e1b1be19d696386305bd6))


### Build and CI

* mutation run in 26 shards on weights re-measured in the 2.8.0 release run ([b602618](https://github.com/mavrovde/viafrei-mcp/commit/b602618a49847403c4168b93120a2a55b910e711))

## [2.8.0](https://github.com/mavrovde/viafrei-mcp/compare/v2.7.13...v2.8.0) (2026-11-29)


### Added

* **rules:** get_driving_rules names the next lorry ban day, computed from § 30 StVO ([a93e814](https://github.com/mavrovde/viafrei-mcp/commit/a93e814ce1fb90ac8e84c2d4df8f4b7fec650773))
* **rules:** get_driving_rules names the next lorry ban day, computed from § 30 StVO ([e4032ec](https://github.com/mavrovde/viafrei-mcp/commit/e4032ec5ebe3bda5b05bf15ef41ed820942b301d))
* **rules:** the computed lorry ban line links the law; review fixes ([041f304](https://github.com/mavrovde/viafrei-mcp/commit/041f3045aa86c597959bd5c875c875eeaacebbb9))


### Fixed

* **answers:** review of the 2.7.14 lane - jams, lamp, charger watch, verdict, qualifier, parity class B, nearest first ([3595b25](https://github.com/mavrovde/viafrei-mcp/commit/3595b25dcb33241bc2efd44fd05ae6ee2657b5fc))
* **answers:** review round 2 - roadworks never a jam, at most N, publishers searched, typecheck ([b5111cc](https://github.com/mavrovde/viafrei-mcp/commit/b5111cc578202f9feca4b937a424d7a646813049))
* **answers:** the milestone answers, stale fuel prices refreshed, JSON as an opt-in transport ([a90f9a5](https://github.com/mavrovde/viafrei-mcp/commit/a90f9a5eb0ded85bc903b997c140816abc0fe80f))
* **fuel:** a refresh is said only as it is; a fresh one is read and answered; at most 20 asks a minute (stale fuel prices) ([e20c15c](https://github.com/mavrovde/viafrei-mcp/commit/e20c15cac3d873a3d028acea89fb8a9ea870afd2))
* **fuel:** held prices older than 30 min ask the live refresher, once per place per 30 min (stale fuel prices) ([d3c2d34](https://github.com/mavrovde/viafrei-mcp/commit/d3c2d34795bdf4e8b9c9702f98c531439b167cb2))
* **nearby:** find_nearby lists nearest first and says what each everyday place is ([#294](https://github.com/mavrovde/viafrei-mcp/issues/294)) ([129c6c1](https://github.com/mavrovde/viafrei-mcp/commit/129c6c1a6d08d191591393105f737ab5985fefc4))
* **parity:** the runner compares errorCode and errorReason and classes each difference A to D ([#262](https://github.com/mavrovde/viafrei-mcp/issues/262)) ([398e85f](https://github.com/mavrovde/viafrei-mcp/commit/398e85f7e889edfe8afae719019c12e60bfc994f))
* **parking:** lorry parking says why its occupancy is withheld and which sources found none ([#295](https://github.com/mavrovde/viafrei-mcp/issues/295)) ([e4b7f02](https://github.com/mavrovde/viafrei-mcp/commit/e4b7f02fd2f5279d744ecb2539b7988eaadef10b))
* **poi:** around a position the name rank is kept, nearest first within it ([#294](https://github.com/mavrovde/viafrei-mcp/issues/294)) ([b74bcee](https://github.com/mavrovde/viafrei-mcp/commit/b74bceed57c242edc4cae8ef3ce2bc48aebcaace))
* **resolver:** a shared town name asked with its Land or Kreis is answered there ([#291](https://github.com/mavrovde/viafrei-mcp/issues/291)) ([5462be1](https://github.com/mavrovde/viafrei-mcp/commit/5462be149051b64d72ee5166cd81bff0c5ac4500))
* **roads:** roadworks outside the asked window are neither listed nor counted; a place's road answer says which sources report jams ([#290](https://github.com/mavrovde/viafrei-mcp/issues/290)) ([833f112](https://github.com/mavrovde/viafrei-mcp/commit/833f1128d4d755490b0b80e9b4b524ea67afe66c))
* **tools:** a motorway asked with a place lists the entries near it first and counts them beside the road-wide total ([5934421](https://github.com/mavrovde/viafrei-mcp/commit/5934421cc1ee005c3426659c6c44342f437919a7))
* **tools:** check_road_status for a place or Land says whether a jam is reported before its entries ([#290](https://github.com/mavrovde/viafrei-mcp/issues/290)) ([adcec48](https://github.com/mavrovde/viafrei-mcp/commit/adcec484d61b17526922a2ed7f36e4d9ef25e942))
* **tools:** the motorway answer leads with its jams, and "is the A7 open?" gets a verdict first ([246a9a2](https://github.com/mavrovde/viafrei-mcp/commit/246a9a225691bbadd2ef1163345a0c5b5cd6675c))
* **tools:** the motorway lamp is red for a full closure only while one is in force ([#289](https://github.com/mavrovde/viafrei-mcp/issues/289)) ([c04f668](https://github.com/mavrovde/viafrei-mcp/commit/c04f668570441abc47dda5faa200fe8057fbebaf))
* **transport:** every client is answered by stream again; JSON only on an explicit Accept (the empty-stream report) ([674bdcc](https://github.com/mavrovde/viafrei-mcp/commit/674bdccc6900a840a2d451a6416a830f273b6446))
* **transport:** Streamable HTTP POST answers are one JSON document (the empty-stream report) ([f96a92b](https://github.com/mavrovde/viafrei-mcp/commit/f96a92b5574825f47f9460cc5cdedd6ca9c1b6c5))
* **watch:** a charger watch on a place waits on the sites find_charging_station shows live ([#292](https://github.com/mavrovde/viafrei-mcp/issues/292)) ([23505f2](https://github.com/mavrovde/viafrei-mcp/commit/23505f21e1bf4d2ba21ac3c48a0854bca720d6e5))


### Documentation

* an ARCHITECTURE page for the bridge, the server and the API they read ([#244](https://github.com/mavrovde/viafrei-mcp/issues/244)) ([5c26205](https://github.com/mavrovde/viafrei-mcp/commit/5c26205df59901821c17154371947dda75d40e76))

## [2.7.13](https://github.com/mavrovde/viafrei-mcp/compare/v2.7.12...v2.7.13) (2026-11-27)


**2.7.11 and 2.7.12 were not published: 2.7.11's mutation gate timed out in shard 7, and 2.7.12's publish dry run failed on a test whose fixture times depended on the clock (it ran near Berlin midnight). npm has neither; 2.7.13 is the first release to carry their changes.**

### Fixed

* **server:** /sse takes Streamable HTTP, a legacy session id POSTed gets 404, ended sessions are logged ([fee0e69](https://github.com/mavrovde/viafrei-mcp/commit/fee0e69fda8106496851f89a0afbf4f05acc7548))
* **test:** tests that render times pin the clock, so a run near Berlin midnight passes ([135d46a](https://github.com/mavrovde/viafrei-mcp/commit/135d46a16bb0f848ad03b37b53c40bb6b729a56e))

## [2.7.12](https://github.com/mavrovde/viafrei-mcp/compare/v2.7.11...v2.7.12) (2026-11-27)


**2.7.11 was not published: its mutation gate timed out in shard 7, twice, so npm has no 2.7.11; 2.7.12 is the first release to carry its changes.**

### Fixed

* **mutation:** weigh static mutants by their cost and split the run into 20 shards ([ffbdd6e](https://github.com/mavrovde/viafrei-mcp/commit/ffbdd6e68d5819c0ddd170dbcc9230801737cc64))

## [2.7.11](https://github.com/mavrovde/viafrei-mcp/compare/v2.7.10...v2.7.11) (2026-11-27)


### Fixed

* **fuel:** cheapest first is true, no current price is said, a stale price is marked ([#299](https://github.com/mavrovde/viafrei-mcp/issues/299)) ([f5cd231](https://github.com/mavrovde/viafrei-mcp/commit/f5cd231e33e4d96998aa46147bf9d754026c6f5d))
* **fuel:** only current prices are ranked cheapest; older and missing prices are marked ([#299](https://github.com/mavrovde/viafrei-mcp/issues/299)) ([811058d](https://github.com/mavrovde/viafrei-mcp/commit/811058d4ac50c96b881b16b13c2a54103b597836))
* **fuel:** the German head says Tankstellen ohne Preis, as the rest of the fuel text ([#299](https://github.com/mavrovde/viafrei-mcp/issues/299)) ([d758ee8](https://github.com/mavrovde/viafrei-mcp/commit/d758ee840156166c6380ed3c66ef5147a5303f91))
* **fuel:** the mixed head names what follows the current prices, older prices, none or both ([#299](https://github.com/mavrovde/viafrei-mcp/issues/299)) ([d7bc2c5](https://github.com/mavrovde/viafrei-mcp/commit/d7bc2c57ce3e707d092170e1d71ffa18ee10e335))
* **fuel:** the unranked line counts only stations not listed, and a mixed list says current prices first ([#299](https://github.com/mavrovde/viafrei-mcp/issues/299)) ([5004650](https://github.com/mavrovde/viafrei-mcp/commit/5004650d5e5621e7211f517c49b57f31f4512cfd))
* **trains:** a departure board's asOf is the board's fetch, not the station register's ([db03223](https://github.com/mavrovde/viafrei-mcp/commit/db03223321ff85f2ab1b2c521261bd987343d36f))


### Documentation

* **changelog:** release-please writes the blocks; no hand-kept Unreleased section ([0e4ba24](https://github.com/mavrovde/viafrei-mcp/commit/0e4ba24179e639a562c211e145d48a92f4399511))
* **release:** review nits on the release-please chain ([b7d0cf9](https://github.com/mavrovde/viafrei-mcp/commit/b7d0cf99648e56c2ac301d0991f9eafd14f56a5d))


### Build and CI

* **release:** one chain from the release pull request to the listings, on release-please ([3b10c26](https://github.com/mavrovde/viafrei-mcp/commit/3b10c26eef37e3cdc9443f4839baf48682dbc300))
* **release:** release-please on the API model, mutation after the tag and before publish ([057cce2](https://github.com/mavrovde/viafrei-mcp/commit/057cce289245846c11d3ca080863331896d6a12b))
* **versions:** check-versions reads the five fields release-please writes beside the root pair ([2b60dff](https://github.com/mavrovde/viafrei-mcp/commit/2b60dff9f787611fbdcb6173b8694176d2f3c036))

## [2.7.10] - 2026-11-27

**Roadworks lines say where the site is, and a publish-gate hang now shows where it stopped.** No tool name, input schema or annotation changes.

### Fixed
- **A roadworks line says where the site is on its road (#290).** On prod, every 2.7.9 `find_roadworks_ahead` line said "Ort nicht angegeben". The API's roadworks rows carry no subtitle and no description, only the chainage (`position.fromKm`, junctions where named) and a point; the 2.7.9 tests had used hand-made rows that all carried a text. A line now says between which junctions the site lies, else its kilometre, else its point; "place not given" remains only for a row with none of them. The test is built from the API's own A7 answer, trimmed (`server/test/fixtures/roadworks-a7.json`).
- **A publish-gate run killed after its verdict now says how far it got (#288).** On the publish runner a gate run was killed at the 120 s deadline after printing its full verdict, four times in about five runs, each time in a different case. The hang is not reproduced: each case takes about 0.6 s locally, and about 750 gate runs in a linux/amd64 `node:24.22.3` container (1 GB, 2 CPUs) did not hang. So its cause is not fixed here. The gate now prints each step after its verdict (removing the workspace, workspace removed, exiting), each with its elapsed milliseconds. The next kill's partial output then names the phase that held it: the removal, the process exit, or, with all three lines printed, the parent still waiting on the pipe. The self-test checks these lines on every run.

### Still open
- #290: criteria B5, D7 and D8 (city jam questions), and the production re-run (E9).
- #288: the root cause, which the next occurrence's partial output will name.

## [2.7.9] - 2026-11-27

**The answers the 2.7.8 question round found wrong or guessed are fixed, and the server runs on API 2.0.7.** No tool name, input schema or annotation changes. A place tool asked for a name that several towns share now answers with the candidates (structured `{ambiguous, query, candidates}`) instead of guessing one.

**Contract note: two additive structured fields.** No field is removed or renamed.
- A place tool's candidates answer is a normal result (not `isError`) with `structuredContent` `{ambiguous: true, query, candidates: [{name, kind, districtCode, kreis, lat, lon}]}`. find_speed_cameras' candidates answer also carries `planningOnly` and `noticeDe`.
- `get_driving_rules` with a place and topic `lez` adds `zoneVerdict: {kind, text}` to its structured content when the API holds a verdict (`kind` is `inside`, `transfer` or `outside`; `text` is the answer's first line). Where no boundary is held, the field is absent and `conditionNote` carries the caveat, as before.

### Added
- **A home page for a browser at `GET /`.** A browser that asks for HTML gets one static page: what the server answers, its tools, resources and prompts, and how to connect. The page is a byte copy of the site's page and is generated into `src/content/home-page.ts`. It is sent with a hash-pinned Content-Security-Policy, `nosniff`, a referrer policy and `Vary: Accept`. An MCP client, `curl` or a request without `Accept: text/html` still gets the empty 404. `/mcp`, `/sse` and `/messages` are unchanged.

### Changed
- **API 2.0.7.** The pin, the contract fixture and the generated operations come from the release tag. The meaning changes come with it:
  - the platform version is the API's own;
  - `meta.asOf` counts only the live families;
  - speed cameras no longer list webcams;
  - Land and "abroad" are read from Land areas.
- **Train boards are no longer cut at five.** The board is asked with `limit` 50, the minutes of the asked window (`duration_min`, 5 to 120) and the asked `categories`.

### Fixed
- **A town name that several towns share is asked, not guessed.** In the round, "Neustadt" took a Hamburg district. Every place tool now answers with up to five candidates, each with its Land, Kreis and coordinates, and asks for the Kreis, the Land or lat/lon (#291).
  - One town held twice (two sources, under 2 km apart) is one place.
  - `find_place` says such a place once and, with `near`, lists the nearest first.
- **"Hauptbahnhof" alone is asked.** `get_train_departures` with only station words ("Hauptbahnhof", "Hbf", "main station") now asks which town is meant instead of answering for the first match (#291).
- **Roadworks say where and when, for the asked days.** `find_roadworks_ahead` used to read a fixed fortnight; it now passes the asked `from`/`to` to the API (default: today and the seven days after). The answer opens with how many sites the window holds. Each line gives the road, what it is, where on the road, its start and end, and the distance; a place's sites come nearest first (#290).
- **`get_driving_rules` opens with the zone verdict of an asked place.** The API sent whether the place lies inside or outside, but the answer listed only the rules (round Q56, Alexanderplatz). The verdict now leads, with the zone's published name. Where no boundary is held, the existing caveat still leads and never says "outside" (#293).
- **A speed-camera list with no announced mobile check says so.** It adds that mobile checks are still possible anywhere (round Q49) (#291).
- **Every `find_speed_cameras` answer carries the § 23 notice.** The candidates of a shared town name and the no-place refusal came without it. They now open with it, and the candidates' structured content carries `planningOnly` and `noticeDe` (#291).
  - The raw JSON a client showed for this tool (#291 B4) is not a server render path: the server's `content[0].text` is prose in every outcome (tested); the cause is most likely the client presenting `structuredContent`, not reproduced. A test over the four outcomes (a list, none, a refusal, candidates) checks that the text is not JSON and holds the notice. The result shape is unchanged.
- **The roadworks count cannot lie.** `find_roadworks_ahead` sends the API the limit it lists by (`limit`, default 20), so the count read from the API's page matches the lines shown (#290).

### Still open
- **#290:** criteria A7 and A8.
- **#291:** B4 (cause not reproduced, see above) and A3, "one match far larger".
- **Not in this release:** #289 (the server-side wording of the road verdict and the jam-first headline), #292 (watch_situation for the chargers find_charging_station shows) and #295 (find_parking for lorries says which sources it searched).

## [2.7.8] - 2026-11-27

**2.7.7 was published as an image only: its npm publish stopped in the mutation gate, so npm has no 2.7.7.** This release carries 2.7.7 with its answers unchanged, plus the fix that lets the mutation run pass.

### Fixed
- **The release mutation run passes its static-mutant bound again.** The npm publish of 2.7.7 stopped in the mutation gather: `src/tools/handlers.ts` had 247 static mutants, over its bound of 220. 2.7.7 added two module-level word tables for lorry rules (26 static mutants) and a module-level arrow for an address with no town (1). Stryker runs the whole suite for each static mutant. All three are now built in function declarations, with the same words and the same behaviour. The older module-level lamp-colour table (9 static mutants) is built in a function too, so the file ends at 211, below its bound of 220 rather than at it; the bound is not raised. The tests now pin every lorry layer and kind word and every lamp colour word, in both languages. Before, the static run marked these words killed or timed out; scored per test, ten of them would have survived.
- **A hung gate run is reported as a hang, never as "ACCEPTED".** In the publish-hygiene gate self-test, a gate run killed at the 120 s deadline has no exit code, and it was read as exit -1. The poisoned tarball was then reported as "ACCEPTED - it would have shipped". That happened twice on this release's pull request, on Node 24; a re-run passed. A killed run is now `CANNOT RUN`, named by its case. The output shows what the gate printed before the kill, and the self-test exits 2. `scripts/tools.mjs` marks a timeout's `ToolError` as `timedOut`, keeps the partial output, and gives callers `exitOf` to tell a hang from an exit code. The eight other self-tests that read `error.status ?? -1` now use `exitOrHang`: a hang stops the suite with `<suite>: CANNOT RUN`, what the program printed, and exit 2. Their verdicts are otherwise unchanged. Those suites are check-leaks, check-sources, check-versions, probe-catalogue, propose-release, release-notes, mutation-workflow and snyk-workflow. No case is slow: each gate run takes about a second, on Node 22 and on Node 24.

## [2.7.7] - 2026-11-27

**The answers the 2.7.6 prod round found wrong are right on API 2.0.4.** `check_road_status` no longer answers "internal" for a motorway asked by number. Four other answers no longer refuse or misname what the user asked: `describe_station` with no departures, `find_address` with a street alone, `check_station_facilities` on a stop that is no DB station, and `describe_station` on a main station. Lorry rules and situation lines no longer read out provider codes. Tool names and input schemas are those of 2.7.6.

### Fixed
- **`check_road_status` answers a motorway asked by number again.** On API 2.0.4 `{road: "A7"}`, `{road: "A1", place: "Bremen"}` and `{road: "A7", vehicle: "long_lorry"}` answered "internal". The words were written for a proposed `roadStatus` shape. API 2.0.4 sends a different one (`counts.currentFamilies`, `sourcesAnswered[].sourceFamily`, entries with `term`, `title`, `subtitle`, `description`, `detail`), and reading `currentBy.length` threw a TypeError. The contract's example sends `roadStatus: null`, so no test met the real shape. The answer now reads API 2.0.4's `roadStatus` (`roadStatusOf`):
  - the tally names the publishers that counted, each once (the holder part of its attribution line);
  - the "Sources that answered" line quotes each source's name, which carries a colon of its own;
  - an Autobahn GmbH entry is said as title · junction — description, and another publisher's entry as its message, with the road named;
  - planned, current and works-programme entries are named by their bucket; every status and term has words in both languages.

  The test is built from prod's A7 answer, trimmed (`server/test/fixtures/road-status-a7.json`).
- **A motorway asked together with a place is that place's situations on it.** The answer already offered this narrowing ("narrow it with a place (road and place together)"), but the motorway path ignored the place.
- **The "tool call failed" log line names a crash.** It now carries the crash's `message` (cut at 200 characters) and a stack `frame`: the first one in the package's own `src/` or `dist/` (not a dependency's), its path cut at the last of them, else the first frame there is. Before, a prod "internal" answer left only `TypeError`. An API failure still logs its kind and no message, because its words may repeat the request's.
- **`describe_station` with `departures: 0` no longer answers invalid_input.** API 2.0.4's `getStationPage` lists at least one departure (minimum 1). The server now asks for one and leaves the departures section out.
- **`describe_station` describes the DB station of the name first.** "Leipzig Hbf" had answered with the tram stop in front of the station. A stop of that name, or of that code (`eva_no`), is described only when DB's register has no station of it.
- **`find_address` with a street and number alone asks for the town.** Before, it answered with the API's generic 400 sentence ("One or more parameters are invalid."). When the query reads as a street and house number with no town or postcode, the answer says which street and number it read and that the town or postcode is missing (`invalid_input`, reason `place_missing`). Any other refusal (a town alone, a query with a town or postcode) is still the API's own.
- **`check_station_facilities` on a stop that is no DB station.** "Stuttgart Charlottenplatz" answered "I do not know a station or stop called …", although the stop search knows the stop. The answer now gives the stop's lifts and escalators where the API publishes them for it. Otherwise it says that the stop, named as asked, is known but is no DB station and has no published lift or escalator status, and points to `describe_station` for the step-free platforms (`out_of_coverage`).
- **Lorry rules are said in words, once each.** Near Haan the answer listed "Kaiserstraße, Haan: priority_route" ten times, once per published segment. Each rule is now one line: the layer in words (Lkw-Vorrangroute, Lang-Lkw-Positivnetz, Beschränkung, Lkw-Zone), the publisher's words or what is limited in words (Höhe, Gewicht, Breite, Länge, Achslast, Durchfahrtverbot; a kind added later is said as published) with the published figure, and the direction where one is stated.
- **A situation line never reads out a provider code or an empty road.** The city of Köln's closure read "- : Straßensperrung", and roadworks read "A7: constructionWorks". A DATEX code is now said by its kind, as the motorway list already did. A situation with no road starts with its words.

## [2.7.6] - 2026-11-27

**The server runs on API 2.0.4 and its answers say what the API gives.** The server's tools, prompts and resources are those of 2.7.5; no tool name or input schema changes, and the reason codes and fields below are additive.

### Fixed
- **The release's mutation run ends inside its 20-minute shards again.** `find_poi`'s OSM word tables (`server/src/tools/osm-words.ts`) were module-level, so Stryker treated their ~1,050 mutants as static and ran the whole suite for each one. That took about two hours against an estimate of 259 s, and shard 6 of the 2.7.4 and 2.7.5 publishes hit its limit, so the publish was skipped. The tables are now built inside functions, so each mutant runs only the tests that read it (about one). A new test pins every word in both languages, so the mutants are killed, not left alive. The file's pieces are measured (`server/scripts/mutation-weights.json`). `scripts/mutation-weights.mjs` now also reads the log of the reusable workflow, whose lines start with `Mutation / `.
- **An empty list is never sent as an empty query value.** The API client left out `undefined`, `null` and `""` but sent an empty array as `name=`, which API 2.0.4 refuses with 400 "empty value". It now leaves out any parameter whose value is empty once joined. The API mock refuses empty values as the API does, so every tool test also checks this (#281).
- **`describe_station` on a stop that is not in DB's register.** API 2.0.4 builds a page for such a stop with no register number or slug. Its `pageUrl` is the stop's page under the nearest station page that lists it, or null. A null page address is left out, so the answer shows the stop's name alone and never the text "null" (#279).
- **`find_parking` lists OpenStreetMap's car parks where no publisher reports a site.** In central Berlin it answered "I know of no parking", but the API's answer carries OpenStreetMap's car parks in `meta.around.osmCarParks`. They are now listed in the API's order and cap:
  - each line gives the name and operator, the distance and the address, then the extract day; the list is credited by the ODbL line the answer carries;
  - in `structuredContent.osmFacilities`, capacity and free spaces are null, never zero;
  - beside the publishers' sites they follow as a separate block;
  - under a free-spaces or facilities filter, the answer first says that the filter cannot be checked for them (#280).
- **`find_charging_station` names a site by its name and address, never by an internal id.** A site with no name was shown by its record id, such as `bnetza_lsr:52.52,13.40:…`. Without `max_power_kw`, `operator` or `conditions`, the tool now asks API 2.0.4 for its place grouping (`group=place`), which folds one place's records into one line labelled by its name and address. Each line gives:
  - the operator, the plugs and the power;
  - the price per kWh as the API publishes it, to three decimals with trailing zeros trimmed ("0,489 €/kWh brutto", "0,59"), marked net or gross, and never printed when it is not published;
  - the live counts with their time. A status that no point confirms now leads with its last counts, followed by "status from 09:36 (9 h 17 min ago) — possibly out of date";
  - "per charging point register" for register places, with the register's release date said once;
  - "located by its address" where that applies.

  Under the list the answer adds "price per kWh published for k of n only", the sites `only_available` hid, by reason, and the site ids a charger watch takes for the places that report a status. With the filters the grouping does not take, each record keeps its own line, named by its name, its operator or "charging site". An empty filtered answer counts the circle by the API's `meta.inRadius` without a second read. `watch_situation` (kind `charger`) names a site without a name by its operator in the same way (#269).
- **`find_place` names the Kreis a place lies in and dates the place data by its day.** Each line now gives the Kreis that the API's place search states ("Kreis Borken", "kreisfreie Stadt München"), and an English answer says "district Borken" or "independent city München". A place without a Kreis leaves no empty slot in its line. An English line gives the English name beside the German one: "München (Munich)". The as-of is the place data's day ("As of 2026-11-23"), never a clock time from its load. When the data carries no time, no as-of is said. The cap of 10 that the head names is the catalogue's and the API's (#268).
- **`check_transit_disruption` says the share of late trips and the alerts, never a bare "No disruptions found."** A region's answer now leads with the share of observed trips that were late at least once. It gives the counts, the source's own window and the stops reporting, for example "Berlin: 23% of observed trips late at least once (1,007 of 4,437 trips in the last 60 minutes, reports from 672 stops)". The same sentence names the trips that skip a stop. The next line gives the median worst delay, the untimed trips and the newest report counted. The counting, change-only and per-line notes follow. The alerts close the answer:
  - when alerts are in force, how many there are (also when the list is cut), each with its lines, headline and end;
  - when none is in force: "none in force now", or that no source covers the area, with the last day one arrived, or that the feeds are not current.

  When reports arrived but no trip had a delay to count, the answer says so and gives the untimed trips and the stops reporting. "No realtime reports" is kept for a window where nothing arrived at all. A region asked by its code is named by the API's name for it. A line asked alone gives its alerts anywhere, and says when the timetable knows no such line. The API does not carry a trend against the window before, the reports behind the counts, the trips cancelled, or its late threshold in minutes, so none of these is said (#270).
- **Every tool refusal carries its reason code.** Most handler refusals carried no `_meta.errorCode`, so the request log and the usage counters could not count them. Examples are an unknown station, stop, motorway or region, a missing station, a watch without kind or key, the eleventh watch, and a bad `stop_watch` call. Each handler now names its own code: `not_found`, `invalid_input`, `limit_reached` or `unavailable`. An API failure is coded where it is worded: a quota or rate limit is `limit_reached`, and an overload is `unavailable`. Where the refusal is about an argument clause, the code comes with an `errorReason`. An unknown region in `check_transit_disruption` gives the new reason `region`, and an unknown place in `get_driving_rules` is now `not_found` (#262).
- **`watch_situation` names a station watched from a name by that name, not by its stop id.** The answer said "I am watching stop 1:de:…" and "Resolved from …: the stop X, DHID 1:de:…". It now says "I am watching stop X" and "Resolved from …: the stop X". `structuredContent.key` still carries the id the platform watches.
- **`describe_location` refuses a call without both coordinates, as `invalid_input`.** It no longer fails inside. A call with no coordinate carries `place_missing`, and a call with only half of one carries `half_coordinate`. The schema check normally refuses such a call first.

### Changed
- **The server runs against ViaFrei API 2.0.4** (`server/api.pin`, the contract fixture copied from the release tag).
  - A refusal under load (problem type `overloaded`, a 429 or a 503) is now told apart from the key's rate or quota by its problem type only. API 2.0.4 sends it RateLimit-Policy but no RateLimit field. It is answered as "the API is busy, ask again in N seconds" with error code `unavailable`, never as a limit reached.
  - A spent quota (`quota-exceeded`) says that the access's quota is used up, not "ask again in a minute".
  - Both answers name the API's own `retryAfter` when it gives one.
  - `find_nearby`'s OpenStreetMap filling stations without a price (`data.osmFuel`) are the released field, credited by the ODbL line the answer carries.
  - A road situation's id goes into the `getRoadSituation` path percent-encoded, slashes, spaces and colons included, because API 2.0.4 takes the id exactly as it lists it. No tool reads one yet; a client test pins the encoding.

## [2.7.5] - 2026-11-26

**The server runs on API 1.2.2.** The server's tools, prompts and resources are those of 2.7.4; what changes is where three answers come from: the place resolver, the stop boards around a point and the station page are the API's released operations.

### Changed
- **The server runs against ViaFrei API 1.2.2** (`server/api.pin`), where the place resolver, the stop boards around a point and the station page are released operations. A place name is resolved by the API (`resolvePlace`) before the place search; `get_departures` around a place resolves the place first and asks the stop boards for its point; `describe_station` reads the released station page.

### Not carried by API 1.2.2
What today's server said and the released API does not return; the answer leaves it out rather than guessing it:
- the **FlixBus/FlixTrain block** after the stops around a place (`get_departures`): the released stop boards carry no long-distance departures;
- on the station page (`describe_station`): a lift's **reason** and **expected return time**, its **tracks** (an English line gives DB's position words instead, or "no location given" only where DB gives none), and the **rail-replacement flag** of a departure;
- a station page section the API gives no time of its own is said without "As of"; the rail lamp and step-free now are left out where such a section holds nothing.

## [2.7.4] - 2026-11-25

**Seven answers carry what today's server says, where the API already returns it.** The server's tools, prompts and resources are those of 2.7.3; what changes is the wording of these answers.

### Fixed
- **`find_parking`** lists each site with its kind, spaces, free places, the share occupied and the operator's status with its time; a reading from another day is dated, and a reading more than 30 minutes old (three of the 10-minute updates today's server assumes when a feed's own cadence is unknown) says its age and is worded as last reported. The head line and the not-full note are today's.
- **`describe_location`** gives the low-emission zone's details under its line: the plaque, an exempt road, a released area and the date of the zone data.
- **`find_poi`** answers with today's head and lines (kind in words, brand, address, distance from the place, the page count and the extract date); a town given with `in` is used as given and `near` is not looked up.
- **`check_weather_warnings`** gives each warning its DWD level name, hazard, area and warn cell, valid window, the headline and the sentence for the drive.
- **`check_autobahn_traffic`** gives one line per entry with since and until, the delay, its length and distance, and the provider's own text; a provider code is said by its kind, never read out.
- **`find_address`** folds one door mapped twice (a chain of points within 150 m with no contradicting postcode or town, names folded as today) into one point with a note, gives the Land and numbers points further apart with their spread.
- **`find_roadworks_ahead`** refuses a calendar date it cannot read with today's message.

## [2.7.3] - 2026-11-24

**Three answers say what the API already returns.** The server's tools, prompts and resources are those of 2.7.2, and one parameter's text (`limit` of `get_departures`) now says it counts per stop around a place; what changes is how `get_departures`, `check_road_status` and `check_weather_warnings` word their answers.

### Fixed
- **`get_departures` around a place or a position** reads the boards of up to 8 nearest stops within 5 km, one per stop code, each with its board and the realtime state (+N min with the expected time, on time, cancelled, no forecast, timetable). A place the place search lacks is found as a stop of that name, taken only in the town the place names. A station id the answer prints is accepted back and goes straight to its board. A board that fails is said for its stop, an empty one with the time it was read until, and when every board fails the answer is the API's failure as an error. The catalogue's `limit` text says it is per stop around a place.
- **`check_road_status` for a motorway** reads 100 rows, reads the same event once, sorts closures first and only then cuts; the tail counts the deduplicated rest and its closures. The answer opens with counts from the lamp reasons (without an article), and gives the provider's headline, subtitle, a description excerpt and its validity; a one-sided validity says from or until.
- **`check_weather_warnings`** gives each warning its level of 4, the DWD event word, the warn area and cell, and says "in force since" only for a warning the API says is in force.

## [2.7.2] - 2026-11-23

**2.7.1 was tagged and its image built, but its npm publish was stopped again: 7 of the 8 mutation shards ran past the 15-minute job limit. 2.7.2 carries the fix and everything 2.7.1 holds.** The server's tools, prompts and resources and what they answer are those of 2.7.1.

### Fixed
- **The mutation run ends inside the 30 minutes a ViaFrei MCP pipeline may take.** Each mutant costs less: Stryker runs the tests on worker threads again, with its own test configuration without the garbage-collection flag a thread refuses (`server/vitest.stryker.config.ts`). 2.7.1 had moved it to separate processes to carry that flag, which made every mutant about 1.7 times as slow. The one test that needs a real collection is declared off there by name and runs in the main suite. There a test also fails after 5 seconds instead of 20, so a mutant that leaves a request unanswered is killed at once instead of timing out the worker. The ~10,700 mutants are also cut into 18 parallel shards instead of 8, dealt by the seconds each piece costs (`server/scripts/mutation-weights.json`, fitted to two measured runs by the tests each piece's mutants run, their timeouts and their count). A static table whose mutants time out (`src/tools/facilities.ts:61-71`) had been weighed far too light and pushed one shard to 19.4 minutes; it now has a shard of its own, and no shard is dealt more than 10 minutes. A measured run took 19 minutes, its slowest shard 14; each shard may take up to 20, the one job allowed more than 15. 18 shards beside the release's other jobs fit GitHub's 20 concurrent jobs, but a pull request's CI running at the same time can hold runners: in the measured run some shards waited up to 6.5 minutes to start. The 70 % floor is unchanged.

## [2.7.1] - 2026-11-23

**2.7.0 was tagged and its image built, but its npm publish was stopped by two release gates; 2.7.1 carries their fixes and everything 2.7.0 holds.** The server's tools, prompts and resources and what they answer are those of 2.7.0.

### Fixed
- **The mutation run starts.** Every shard's initial test run failed before a mutant was tried: Stryker's vitest runner started worker threads, which refuse the `--expose-gc` flag the server's test config gives its workers. It now runs vitest in forked processes.
- **The pre-release end-to-end run asks the API's fixture world for names it holds.** Five cases asked for "Köln Hbf" and the region "VBB", which the API's synthetic test world does not contain, and the server refuses a name it cannot find, as the hosted server does. Against a real API they now ask a stop the API lists and that stop's district, as the road cases already ask its motorway.

## [2.7.0] - 2026-11-23

**The server is in this repository.** From 2.7.0 the ViaFrei MCP server is built, tested and released here, as the container image `ghcr.io/mavrovde/viafrei-mcp:2.7.0`, and it reads the ViaFrei API, never a database. The npm package and the image carry one version, and the catalogue they ship is the server's own. Its tools, prompts and resources are those of 2.6.40, and they answer in 2.6.40's words, except where the database does not yet hold what an answer needs (accepted gaps).

### Added
- **The server's container image**, `ghcr.io/mavrovde/viafrei-mcp:<version>` (`image.yml`, `server/Dockerfile`). It is released only from an annotated `vX.Y.Z` tag on main that equals both `package.json` versions, with CI green on that commit and the server's tests passed in the same run. Trivy must find nothing HIGH or CRITICAL before anything is pushed. The image is pushed by digest, signed keyless and attested (SLSA provenance, SPDX SBOM). It is tagged only after cosign verify passes with the identity pinned to this workflow, and after the digest has run as uid 10001 with a read-only root file system and answered `/healthz`. Every action is pinned by full SHA, and every job ends within 15 minutes (`npm run test:image`).
- **The HTTP hardening the hosted server runs**: the `Host` and `Origin` allow-list (403) and CORS; the session caps; the per-address limits behind a trusted proxy; the body bound; the idle session lifetime and its sweep; and the usage counters, one structured log line per bucket. Each is set by the `MCP_*` keys in the README. The SSE keep-alive and idle connection timeouts outlast the edge's limits. SIGTERM writes the last usage bucket, then exits 143.
- The server card at `/.well-known/mcp.json`, `/.well-known/mcp/server-card.json` and `/mcp/server-card`, readable from any origin; `/.well-known/security.txt` and the favicons redirect to viafrei.de.
- **A fault line beside each request line that went wrong**, as the hosted server writes it: `server_5xx` (error), and `rpc_unknown_method`, `tool_unknown`, `tool_error` (with the tool's `code` and `reason`) and `rpc_error` (warn). A refused request (429) writes none. The line holds the same closed field list as the request line, never an argument or an address.
- **`find_parking` answers `kind=disabled_badge`**: the on-street bays reserved for a disabled parking permit near the place, with their counts and, where a sensor reports, free or occupied. `road` together with it is refused, with `_meta.errorCode`.
- **The share-alike sentence after the credit line** when a credit of the answer is licensed CC BY-SA, in the answer's language and in today's server's words: it names the licence the source gives and, when that is not CC BY-SA 4.0, the CC BY-SA 4.0 we release our adaptation under; two differing licences are both named, joined by " / ". An ODbL database gets no such sentence.
- **The person-name rule of the leak sweep** (`scripts/person-names.mjs`, run by `check-leaks.mjs`): a string literal in a test may not read as a person's name; tests use placeholders such as Max Mustermann. A finding names the file, the line and the length, never the name.
- **`scripts/parity-attribute.mjs`**: attributes every row in which a parity run's old and new answers differ to its cause (a named database gap, the credit, structuredContent, an `isError` flip, or "unexplained"), by the smallest set of masks that makes the two equal.

### Changed
- **The HTTP answers are the hosted server's again.** A GET or HEAD on `/mcp` without a session is 405 with `Allow`, and so is any other method. A request naming an ended session is 404 with -32001, and one with no session is 400. A body that is not JSON is 400 with -32700, an oversized one is 413 with -32600, and JSON that is no JSON-RPC message is 400 with -32600. An unknown `/messages` session is 400. `/readyz` answers `ok`, `slow` or `degraded`. Any other path is a JSON 404 naming the endpoint, and `/` is a bare 404.
- The server's copy of the catalogue and its version follow main's 2.6.40.
- **Every credit row carries its links as today's server prints them**: the provider's terms address, and, where the licence asks for it, `Lizenz: <licence>, <address of its text>`; a credit that already spells its licence's address gets no second one. An empty answer credits only what it listed.
- **The tools answer in today's server's words**: the heads, the lines, the "no result" sentences and the refusals of every tool, in German and English, checked against answers recorded from the running server. Where the database does not yet hold what an answer needs, the difference is a named, accepted gap.
- Every tool error carries `_meta.errorCode` (`invalid_input`, `not_found`, `limit_reached`, `unavailable`, `internal`).

## [2.6.40] - 2026-11-20

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.6.40 while the registry's latest is 2.6.18, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string and the capture date moved.

## [2.6.37] - 2026-11-19

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.6.37 while the registry's latest is 2.6.18, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string and the capture date moved.

## [2.6.23] - 2026-11-18

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.6.23 while the registry's latest is 2.6.18, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string and the capture date moved.

## [2.6.18] - 2026-11-16

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.6.18 while the registry's latest is 2.6.17, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string and the capture date moved.

### Changed
- **Freshness and Version sync run once a day** (06:00 and 06:30 UTC). Freshness ran every six hours and Version sync hourly, so this saves about 780 Actions runs a month (owner, 2026-11-15: use GitHub by minimum). Run Version sync by hand right after a release.

## [2.6.17] - 2026-11-14

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.6.17 while the registry's latest is 2.6.16, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

## [2.6.16] - 2026-11-14

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.6.16 while the registry's latest is 2.6.15, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string and the capture date moved.

**FlixBus and FlixTrain departures.** No tool was added, renamed or removed and no
input changed; there are still twenty-four tools, and the sources are 277, one more
than in 2.6.15.

### Added (server 2.6.16)

- **FlixBus and FlixTrain on the departure board.** `get_departures` adds a block of
  long-distance coaches and trains after the local departures, at a stop and around a
  place, with the realtime delay where Flix publishes one and a note where none
  stands behind a departure. A departure the DELFI timetable already lists is not
  shown twice, and a block that cannot be read leaves the board as it was. The
  transit card on viafrei.de shows the same block.
- **One new source.** The timetable and realtime Flixbus France publishes on
  transport.data.gouv.fr, under ODbL 1.0, kept as a share-alike database of its own;
  only an answer that lists a FlixBus or FlixTrain departure carries its line, and
  SOURCES.md describes the offer that comes with it.

## [2.6.15] - 2026-11-13

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.6.15 while the registry's latest is 2.6.14, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

**Fuel prices fetched when you ask, and a steadier viafrei.de.** No tool, input or
answer shape changed; there are still twenty-four tools, and the sources are the same
276 as in 2.6.14.

### Changed (server 2.6.15)

- **Fuel prices are read when someone asks for them.** The server no longer refreshes
  the prices of the large cities and the motorway corridors on its own schedule:
  Tankerkönig's terms ask for requests that a person starts, so a price is now
  fetched for the question that needs it, and prices already read are kept. Every
  answer still gives each price with the time it was read.
- **A question you ask always gets its turn.** Background updates can no longer use up
  a source's request allowance and leave a person's question waiting.

### Fixed (server 2.6.15)

- **On viafrei.de**: pages no longer stall for several seconds after each motorway
  update, pages answer more reliably while the site is busy, and the fuel and
  charging station lists are built several times faster.

### Bridge

- No change to the bridge itself: the package moves to the server's number, and the
  README, SOURCES.md, API.md and the catalogue snapshot describe server 2.6.15.

## [2.6.14] - 2026-11-13

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.6.14 while the registry's latest is 2.6.12, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**CHANGED** — the automation knows what moved, not what it means:

- tools: find_speed_cameras differs between the server and the snapshot
- tools: check_transit_disruption differs between the server and the snapshot
- tools: describe_station differs between the server and the snapshot

**Speed-camera lists from three more cities and from OpenStreetMap, punctuality for
a line asked without a place, and DB's own departure board at the large stations.**
The server moved from 2.6.12 to 2.6.14 (2.6.13 was not mirrored on its own; this
release covers both). No tool was added, renamed or removed, and no prompt or
resource changed. `check_transit_disruption` gained an optional argument, `line`.
The description of `find_speed_cameras` was rewritten and its `limit` now applies to
each block of the answer. `describe_station` is now annotated as reaching an outside
source (`openWorldHint: true`); its arguments did not change.

### Added (server 2.6.13 and 2.6.14)

- **Speed-enforcement locations from Bottrop, Konstanz and Essen** in
  `find_speed_cameras` and on the place pages' card: Bottrop's current speed-check
  sites (Datenlizenz Deutschland – Zero 2.0), Konstanz's stationary radar units from
  the city's yearly statistics (CC BY 4.0) and Essen's weekly plan of announced mobile
  checks (Datenlizenz Deutschland – Namensnennung 2.0), a row for each street on each
  day, kept until the day is over.
- **OpenStreetMap's fixed speed cameras** (ODbL 1.0), as a block of their own after
  the official rows, with their own count (`osmTotal`) and credit, and only for a
  municipality where no official source we hold publishes fixed or section-control
  cameras. They are an eighth ODbL database of ours, offered under ODbL 1.0 like the
  other seven ([SOURCES.md](SOURCES.md)).
- **`check_transit_disruption` by line.** `line` ("RB33", "S1", "RE 1") answers for
  the districts the line runs through; when lines of that name run in several
  regions, the answer lists them and asks which one is meant. With `region`, it is
  that region's line of the name. The figures stay region-wide.
- **DB's own departure board at the large stations.** For the category 1 and 2
  stations, the station page and `describe_station` take the platform and
  destination of the trains they list from DB's board; a row DB answered says so
  (`"by": "db_timetables"`), and the page says when DB last answered.

### Changed (server 2.6.13 and 2.6.14)

- **`find_speed_cameras` says what § 23 Abs. 1c StVO covers**: a driver's use of a
  device that shows enforcement, not the publication of the locations. Every answer
  still opens with the notice, for planning before a trip or during a stop.
- **Place names**: "Homburg" finds Bad Homburg v.d.Höhe as well as Homburg in the
  Saarland.

### Fixed (server 2.6.13 and 2.6.14)

- **Road answers**: a road with only a weight limit is no longer called closed, and
  a closure is over when the dates in its own text say so.
- **`get_train_departures`** now says whether a time lies beyond what DB has
  published yet or the station is one DB does not cover, and names the window it
  looked at.
- **"+N more" counts only rows the result really holds**, and `find_parking` tells
  you when the limit hid some matching sites.
- **Station lifts**: each lift appears once, and an inventory entry with no live
  reading can no longer override a lift that reports its state.
- **On viafrei.de**: a home tile that cannot load says so after 1.5 seconds and tries
  again; a place page the site has not read yet answers "busy" rather than "not
  found"; and every charging page in the sitemap opens directly, without a redirect.

### Bridge

- No change to the bridge itself: the package moves to the server's number, and the
  README, SOURCES.md, API.md and the catalogue snapshot describe server 2.6.14.

## [2.6.12] - 2026-11-12

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.6.12 while the registry's latest is 2.6.9, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string and the capture date moved.

## [2.6.9] - 2026-11-11

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.6.9 while the registry's latest is 2.6.8, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

## [2.6.8] - 2026-11-11

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.6.8 while the registry's latest is 2.5.28, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string and the capture date moved.

## [2.5.28] - 2026-11-09

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.5.28 while the registry's latest is 2.5.25, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

## [2.5.25] - 2026-11-09

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.5.25 while the registry's latest is 2.5.22, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string and the capture date moved.

## [2.5.22] - 2026-11-08

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.5.22 while the registry's latest is 2.5.21, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

## [2.5.21] - 2026-11-08

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.5.21 while the registry's latest is 2.5.20, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string and the capture date moved.

## [2.5.20] - 2026-11-07

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.5.20 while the registry's latest is 2.5.8, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**CHANGED** — the automation knows what moved, not what it means:

- tools: find_charging_station differs between the server and the snapshot

**Lorry chargers, free charging from the operator's own tariff, and refusals that
show the call to make.** The server moved from 2.5.8 to 2.5.20 in twelve patch
releases. No tool, prompt or resource was added, removed or renamed.
`find_charging_station` gained one value: `connector` accepts `"mcs"`, and the
description of `conditions` now says where "free of charge" can also come from. No
other argument changed.

### Added (server 2.5.9 to 2.5.20)

- **`connector: "mcs"` in `find_charging_station`**: the Megawatt Charging System,
  the plug of heavy electric lorries, for a lorry or truck only. The plug filters
  are decided point by point, so an answer lists only the plugs a site's points
  actually carry.
- **"Free of charge" from the operator's tariff.** `conditions: ["free"]` also
  counts a site whose operator publishes an ad-hoc tariff of 0 that is at most 90
  days old, beside the Bundesnetzagentur's register. A site that states nothing is
  left out and counted, never assumed.
- **Discovery on both hosts**: the server card at
  `mcp.viafrei.de/.well-known/mcp/server-card.json` and `viafrei.de/.well-known/mcp.json`
  is the same document, and `viafrei.de/.well-known/security.txt` (RFC 9116) names
  the contact for security reports.
- **On viafrei.de**: a page for developers (a quickstart per client, a recorded
  try-it call, every tool with an example question) and one for businesses (what a
  business may do with each class of source); a dashboard layout at 1024 px and
  wider, with the list beside a map whose marks link to the rows; station pages for
  U-Bahn and Stadtbahn stations, found through OpenStreetMap, each listing the tram
  and bus stops around it with live departures; "use my location" at a station, a
  fuel or charging station or a rest area opening that place's page.

### Changed (server 2.5.9 to 2.5.20)

- **Refusals say what would work.** An input that is missing or cannot be used is
  answered with an example call, and the refusals (invalid input, not found, out of
  coverage) are told apart from server faults by `_meta.errorCode`.
- **Pages open with their answer on a phone**: a motorway, place or station page
  starts with its traffic light, its count and the first items; credit lines fold
  together with the figures they credit, never apart from them.
- **Departure boards refresh every minute in place** while the page is open in
  front of you.
- **Shorter addresses for fuel and charging pages**: the description alone, a short
  key only where two pages share one, and every older address redirected.

### Fixed (server 2.5.9 to 2.5.20)

- **One misread date no longer stops a city's traffic messages**: a demonstration
  announced for one day was read as a closure ending as it began, and the whole run
  was refused.
- **Fast motorway messages no longer wait behind the large feeds** of the national
  access point, so they refresh at their own rhythm again.
- **The home's "most affected stations" block** reads every regional realtime feed,
  counting a departure two feeds both report once.
- **The city centre of Köln carries its own name once more**; a place page now
  answers inside two seconds while its cards are still loading, and no sitemap part
  times out any longer.

### Bridge

- **README and SOURCES.md describe server 2.5.20.** The README's "New" box covers
  2.5.9 to 2.5.20, two answers captured from server 2.5.20 on 2026-11-08 were added
  (an MCS charger near München, and a refusal with its example call), the station
  section gained the U-Bahn and Stadtbahn pages, the minute refresh and the dashboard,
  and the developers section names the error codes and the discovery files.
  SOURCES.md was compared again with `viafrei://attribution`: 270 rows, one added
  (which tram stops have an underground OpenStreetMap station, a seventh ODbL
  database, with its own obligation section), and the charging section names the
  operator tariff as a second source of "free of charge" and the `mcs` plug.

## [2.5.8] - 2026-11-03

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.5.8 while the registry's latest is 2.5.7, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**CHANGED** — the automation knows what moved, not what it means:

- tools: the server has describe_station, the snapshot does not
- tools: check_autobahn_traffic differs between the server and the snapshot
- tools: get_train_departures differs between the server and the snapshot
- tools: check_station_facilities differs between the server and the snapshot

**A whole railway station in one answer, one Bundesland's motorways, and pages for
every Land, fuel station and charging site.** The server moved from 2.5.7 to 2.5.8.
One tool was added, `describe_station`; none was renamed or removed.
`check_autobahn_traffic` gained an argument (`land`), and `roads` is no longer
required, because a call gives either `roads` or `land`. The descriptions of
`get_train_departures` and `check_station_facilities` were shortened and now send a
question about a station as a whole to `describe_station`; their arguments did not
change. No prompt or resource was added, removed or renamed.

### Added (server 2.5.8)

- **`describe_station` — one railway station as its page on viafrei.de shows it**:
  the address, the platforms that are step-free now, the lifts and escalators (out of
  service first), the platforms with their heights, the next departures with live
  delays (`departures`, 0 to 10, default 10), the service alerts, and parking and
  charging at the station, each block with its own "As of" time and a link to the
  station page. A station is named with `station` or, from an earlier answer, by its
  `eva_no`; a name that fits several stations is answered with the candidates.
  Read-only and idempotent.
- **`check_autobahn_traffic` by Bundesland.** `land` (one of the sixteen Länder)
  answers with the motorways of the whole Land as its new page shows them: the
  counts of closures, warnings and roadworks, the longest jams and each motorway with
  something in force, paged with `cursor`. It is given instead of `roads`, `place`,
  `lat`/`lon` and `radius_km`, and says how an event is placed in a Land (by the
  nearest town, so near a border it can be the neighbouring Land).
- **On viafrei.de**: a page for each of the sixteen Länder and an index of them, with
  the motorways now, facts (the area from the Statistisches Bundesamt among them) and
  the largest towns; a page for every fuel station and every charging site, linked
  from the fuel and charging cards and from the answers of `find_fuel_station`,
  `find_cheapest_fuel` and `find_charging_station`; the Land pages and each kind of
  station page in sitemaps of their own; and a site search that finds the Bundes- and
  Landesstraßen ("B 51" opens its page; "L 249", a number several Länder use, offers
  one result per Land).
- **Maps that show the road.** Closures, roadworks and jams are drawn along the road
  between the two ends the publisher gives, a station's map marks its lifts, every
  map says how fresh it is, and the traffic light and the map of a place or a station
  refresh in place every two minutes. A map that is not ready in time is shown as its
  text, so the page never waits for it.

### Changed (server 2.5.8)

- **The header's suggestions do not wait for a slow read**: a part that does not
  answer in time is left out and said to be missing. The site search and the MCP
  tools read one shared list of junction and station words.
- **The header's place bar**: a recent place opens the place it names, a station
  chosen from the search is remembered as that station and reopens its page, and the
  rows look the same on a phone and a desktop.

### Fixed (server 2.5.8)

- **Lift states agree with the station page.** `check_station_facilities` judges the
  lift and escalator states by the station page's rule; Leipzig Hbf's lifts were
  counted differently by the two.
- **Roadworks in big cities.** `check_road_status` and `find_roadworks_ahead` by
  place again include the city and Land roadworks of large cities such as Berlin and
  Köln, which a slow read had left out, with the total still counting the whole
  radius.
- **The weather card answers again**: the DWD warnings no longer time out while they
  are loaded.
- **A page opened directly**, from a bookmark or an app, is no longer refused while
  automated traffic is being limited.
- **Motorway branches** that begin at their own Autobahndreieck appear in their
  motorway's list once more, and a traffic light whose reading is old turns grey
  and shows when it was read.
- **A station page fits a phone's width** again.

### Bridge

- **README and SOURCES.md describe server 2.5.8.** The README's "New" box covers
  2.5.8, the station section and the site search were brought up to date, a
  paragraph on the Land, fuel-station and charging-site pages was added, two
  answers captured from server 2.5.8 on 2026-11-04 were added (Leipzig Hbf by
  `describe_station`, Hessen's motorways by `check_autobahn_traffic` with `land`),
  and `describe_station` is in the catalogue's "Public transport" group. SOURCES.md
  was compared again with `viafrei://attribution`: 269 rows, one added (the area of
  each Land, from the Statistisches Bundesamt, shown only on the Land pages), two
  credit lines corrected that had changed in 2.5.7 (MobiData BW's Heidelberg and
  Konstanz parking, now CC BY 4.0), the smartlab charging sites described as no
  longer answering since 2.5.6, and the street maps' third arrangement of 2.5.6
  named; its tool counts are those of the 2.5.8 snapshot (24 tools, 22 read-only, 20
  live calls for a re-check).

## [2.5.7] - 2026-11-03

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.5.7 while the registry's latest is 2.5.6, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

## [2.5.6] - 2026-11-03

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.5.6 while the registry's latest is 2.5.5, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

## [2.5.5] - 2026-11-03

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.5.5 while the registry's latest is 2.5.3, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**CHANGED** — the automation knows what moved, not what it means:

- tools: the server has find_speed_cameras, the snapshot does not
- tools: find_charging_station differs between the server and the snapshot
- tools: find_nearby differs between the server and the snapshot
- tools: get_departures differs between the server and the snapshot

**Speed-camera locations for planning, everyday needs and departures near a place.**
The server moved from 2.5.3 to 2.5.5. One tool was added, `find_speed_cameras`; none was renamed or removed. `find_charging_station`
gained an argument (`conditions`), `get_departures` gained three (`place`, `lat`,
`lon`), and `find_nearby`'s `categories` gained nine values (eight needs, and
`safety`, the 2.5.4 name for two of them); their descriptions say so. No prompt or
resource was added, removed or renamed. The examples below were checked against
answers from the running server 2.5.5 on 2026-11-03.

### Added (server 2.5.4–2.5.5)

- **`find_speed_cameras` — published speed-enforcement locations, for planning
  only** (2.5.4). It lists what four towns publish: the fixed and red-light cameras
  of Düsseldorf and of Karlsruhe (with Rheinstetten), Köln's tables of measuring
  sites (never called fixed cameras, because the publisher does not say whether a
  camera stands there) and Aachen's log of this year's mobile checks, for the town as
  a whole. The list is ordered by kind and street, never by distance, and says when
  each source was last read and the date its publisher gives. Every answer, every
  empty answer and every refusal opens with the § 23 Abs. 1c StVO notice, in the
  answer's language with the German original beside it and as
  `_meta.conditionNote`: a driver may not use such a function while driving. The
  tool's description tells the assistant to offer the list for before the trip or a
  stop when the person says they are driving, and never to read locations to a
  driver; `watch_situation` refuses to watch for speed cameras. The place pages of
  viafrei.de carry the same list as a card, under the same notice.
- **Everyday needs near a place** (2.5.4, split in 2.5.5). `find_nearby` answers
  `groceries`, `health`, `money`, `food`, `lodging`, `garage`, `police` and
  `toilets` when they are named in `categories`, up to five each from OpenStreetMap,
  each in its own radius of 1 to 2 km, widened up to 5 km where fewer than three are
  near; the five categories it had before are still the default. The place pages show
  the same places as cards.
- **`get_departures` around a place or a position** (2.5.4). Given `place` or
  `lat`/`lon` instead of a stop, it answers with the nearest stops within 5 km and
  their next departures in the coming hour — three for the nearest stop that has
  any, two for each other — each stop with its `stop_id` for a follow-up. The stops,
  the departures and the credits are those of the place page's card. `limit`, which
  applies to one named stop, is refused in that mode with a sentence saying so.
- **Charging by terms of use** (2.5.4). `find_charging_station` takes `conditions`
  (`open247`, `card`, `free`, `public`), and the charging card filters the same way.
  Only the Bundesnetzagentur's charging register states these terms, so a site that
  states nothing is left out and counted, never assumed to qualify.
- **Trier's car parks with their free spaces** (2.5.4): the 29 car parks and lots of
  the Stadtwerke Trier, 28 of them placed, in `find_parking` and on the parking
  card, Trier's first parking source.
- **On viafrei.de** (2.5.4): the bus and train card lists each stop as a small
  departure board (the countdown over the clock, the line as a badge, the
  destination, the platform, the state as a word and a symbol) with its facilities
  folded underneath and chips that show one kind of service; the station board is
  drawn as a platform display, with departures and arrivals on two tabs; the fuel
  card sorts by your grade, the choice kept on your device only after you click.

### Changed (server 2.5.4–2.5.5)

- **Police and public toilets are two needs** (2.5.5). Server 2.5.4 answered them
  together as `safety`; 2.5.5 answers `police` and `toilets`, as two cards on the
  place pages and as `needs.police` and `needs.toilets` in `find_nearby`'s result,
  where 2.5.4 carried `needs.safety`. `safety` is still accepted as a category and
  answered as both, so no call is refused; a client that read `needs.safety` reads
  the two new keys.
- **One card format everywhere** (2.5.4). A motorway page's fuel, charging,
  weather-warning and road-weather cards, and a station page's departure rows, are
  drawn like the place pages' cards, with the same short sources line and the full
  credits behind a fold.

### Fixed (server 2.5.4–2.5.5)

- **A 22 kW AC charger is no longer labelled DC** (2.5.4): a point published as
  22.08 kW, and a Type 2-only site up to 43.5 kW, is AC in `find_charging_station`
  and on the card.
- **One departure is listed once** (2.5.4): "RE5" and "RE 5 (RRX)", or "Hbf" and
  "Hauptbahnhof", at the same minute and platform are one row, in every departure
  tool and on every board.
- **The station board's columns keep one line each on a phone** (2.5.5), instead of
  collapsing to one letter a line.
- **Smaller fixes on the site** (2.5.4): a quiet motorway's "nothing reported" line
  stays compact on a phone, the fuel card says "loading" only while the prices are
  being read, the place pill links to the place its text names, a 404 page's own
  scripts run, and a parking publisher's delay line appears only on a card that
  lists one of its sites.

### Bridge

- **README and SOURCES.md describe server 2.5.5.** The README's "New" box covers
  server 2.5.4 and 2.5.5, its place, station and motorway sections were brought up
  to date, five answers captured from server 2.5.5 on 2026-11-03 were added (speed
  cameras in Düsseldorf, chargers with terms of use, police and toilets in Fulda,
  departures around Köln-Ehrenfeld, car parks in Trier), and `find_speed_cameras`
  is in the catalogue's "On the road" group. SOURCES.md was compared again with
  `viafrei://attribution`: 268 rows, the 262 of server 2.5.2 unchanged in line and
  status, and six added (the four towns' speed-enforcement locations and Trier's
  two parking rows), with a section of its own on the speed-camera sources and their
  notice; its tool counts are those of the 2.5.5 snapshot (23 tools, 21 read-only,
  19 live calls for a re-check).
- **The README generator reads "Abs." as an abbreviation**, so the first sentence
  of `find_speed_cameras` is no longer cut at "§ 23 Abs."; a self-test case pins it.
- **The leak sweep allows the public numbers the new answers carry**: a Leipzig
  postcode, the Köln district code and three of its stop-id parts, and two Trier
  car-park numbers. The postcode was already in older README answers in the
  history, so the sixteen historical blobs that held it now declare one
  recorded number each instead of two.

## [2.5.3] - 2026-11-02

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.5.3 while the registry's latest is 2.5.1, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and eleven tools differ from the
2.5.1 snapshot — `check_autobahn_traffic`, `find_cheapest_fuel`, `find_fuel_station`,
`find_parking`, `check_road_status`, `find_charging_station`, `find_hydrogen_station`,
`find_nearby`, `find_sharing`, `get_driving_rules` and `check_weather_warnings`. In
each, only the description of the `place` argument changed, as of server 2.5.2: a
place and lat+lon may now be given together, and then the coordinate answers with the
place as its label; the call is refused only when the two are further apart than the
tool searches — `radius_km` for `check_autobahn_traffic`, 10 km plus the town's
extent for `get_driving_rules`. Nothing else in their schemas, names or annotations
moved.

The server moved from 2.5.0 to 2.5.3. This package mirrored 2.5.1 with no
description; what 2.5.1, 2.5.2 and 2.5.3 bring is described here. No tool, prompt or
resource was added, removed or renamed. In 2.5.2 the description of the place
argument changed in the tools that take a place, because a place may now come with
a coordinate (below). 2.5.3 changes the website only: the tools answer as in 2.5.2.

### Added (server 2.5.2–2.5.3)

- **A site search in every page's header.** viafrei.de has one search box at the top
  of every page (the fuel price page excepted, which runs no script) and a search
  page of its own, [viafrei.de/en/search](https://viafrei.de/en/search). It finds
  motorways in any spelling ("A 7", "BAB 7", "Autobahn 7", "A07"), places, stations,
  junctions, areas, points of interest and the site's own pages, grouped by kind,
  best group first. Since 2.5.3 "AS" and "Anschlussstelle" ask for an exit, so "AS
  Dresden-Neustadt" finds the exit, as "Kreuz" and "Dreieck" ask for an interchange.
- **One page for every Autobahnkreuz and Autobahndreieck**, named the way people
  search for it: "Kreuz Weinsberg (Weinsberger Kreuz)" in German, "Weinsberg
  interchange" in English. An interchange used to be an exit page of each motorway
  it joins, under two unrelated addresses; now every motorway's page for it points
  search engines at one address, the one listed in the sitemaps, and links the
  other motorways it meets.
- **The home's place box finds motorways and junctions** (2.5.3). Typing "A4",
  "A 4", "Autobahn 4" or "Dreieck Heumar" used to answer that no place of that name
  exists; the suggestions now list the motorway first, then the motorways it begins
  and the junctions, then the places, each line opening the motorway's or the
  exit's page. A query that names no road is answered exactly as before.
- **Redesigned cards on viafrei.de.** The fuel card is a small price table per
  station, the cheapest price marked, the charging card one block per site
  (operator, power with its AC, DC or high-power class, plugs, live status beside
  the same words the tool uses), the buses-and-trains card lists every stop in full (up to eight, the railway station
  first), and the road weather on the motorway pages shows each forecast slot's air
  temperature and rain or snow.
- **One sources line on every card**: a short line naming the providers in view,
  the notes that must stay visible kept in view, and the full credits behind a
  fold that opens without JavaScript.
- **A "Next" row** at the end of the first answer of every place, motorway, exit and
  interchange page: the roads its cards name, and one link that opens the connect
  page with a question about that page ready to ask your assistant. A motorway page
  now opens with today's counts and names the junctions where something is
  reported.
- **The connect page says how ViaFrei works on a phone**, with pictures of the steps.
- **North Rhine-Westphalia's single traffic messages** (VIZ.NRW's
  "Einzelmeldungen", dl-de/zero-2-0) are held as a second backup of the NRW police
  and Land messages: a message both carry is shown once, crediting both, and the
  backup answers alone while the main feed cannot be read.

### Changed (server 2.5.2–2.5.3)

- **A place and a coordinate can be given together** (2.5.2). The tools that take a
  `place` used to refuse a call carrying both `place` and `lat`/`lon` ("they can
  disagree"), which is what an assistant does when it knows where you are and hears
  "in Fulda" as well. Now the coordinate answers and the place is its label, as
  long as the two lie within the tool's own search reach of each other (a town's
  extent added); further apart, the call is refused, saying how many kilometres
  separate them and asking which one is meant. A Land or Kreis beside a coordinate
  is judged by whether the point lies inside it. The place descriptions say so, and
  a call with neither a place nor a coordinate is told to ask the person for a town,
  a postcode or their position. `check_transit_disruption`'s `region` beside a
  coordinate is still refused, because a region is an area rather than a point.
- **A refusal names which rule refused it** (2.5.2). Besides `_meta.errorCode`, an
  `invalid_input` about how the place, stop or station was given now carries
  `_meta.errorReason`, one of
  `place_missing`, `place_and_coords`, `half_coordinate`, `road_not_point` or
  `two_ways_in`, so a client can tell "no place given" from "two ways in that may
  disagree" without parsing the sentence. Asked live of 2.5.2, `find_charging_station`
  with `place: "Weinsberg"` and a coordinate in Hamburg answered `place_and_coords`:
  "The place "Weinsberg" is 492 km from lat/lon — further than the 15 km searched
  here", and `lat` alone answered `half_coordinate`.
- **The road tools read a motorway number the way the site search does** (2.5.2):
  `"A07"` is the A7, like `"A 7"` and `"a7"`.
- **The place bar is part of the page**, not a dialog (2.5.2): the search box, your
  recent places as chips, and since 2.5.3 "Use my location" on a row of its own
  above the search rather than beside the box, where it read as the search button.
  "All of Germany" is one control, the choice in the page's headline; the second
  "All of Germany" chip below it is gone (2.5.3).
- **An exit page's map** frames the junction and its neighbours, at most 20 km
  across, instead of the whole motorway.
- **The files for AI tools**, [llms.txt](https://viafrei.de/llms.txt) and
  [llms-full.txt](https://viafrei.de/llms-full.txt), describe every kind of page on
  the site, with an English and a German example of each.
- **A click between ViaFrei's own pages keeps its referrer**; other sites still get
  none.

### Fixed (server 2.5.1–2.5.2)

- **Place and station pages stay available when one network floods them** (2.5.1):
  those pages are limited per network, so a scraper rotating thousands of addresses
  cannot slow them for everyone else. Search engines and every other page are not
  affected.
- **Going back restores the place you had chosen**, because the choice of position
  is written in one place only.
- **A station page shows its parking and charging first**, and its area cards wait
  for the page's own deadline.

### Bridge

- **README and SOURCES.md describe server 2.5.3.** The README's "New" box covers the
  server releases 2.5.1 to 2.5.3 (the site search, the interchange pages, the place
  box, the redesigned cards, a place given with a coordinate), its site sections
  were rewritten to match, and two answers captured from server 2.5.2 on 2026-11-02
  were added, with the two refusals of a place given with a coordinate. SOURCES.md was compared again with `viafrei://attribution`: the same
  262 rows, one status changed (VIZ.NRW's single NRW traffic messages, planned
  until 2.5.1, held since 2.5.2). No code change.

## [2.5.1] - 2026-10-30

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.5.1 while the registry's latest is 2.5.0, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string and the capture date moved.

## [2.5.0] - 2026-10-29

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.5.0 while the registry's latest is 2.4.9, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

The server moved from 2.4.4 to 2.4.9 while this package mirrored each version with no
description. What those releases and server 2.5.0 brought is described here. No tool,
prompt or resource was added, removed or renamed, and no argument or description
changed.

### Fixed (server 2.5.0)

Server 2.5.0 fixes bugs only; no tool, prompt or resource was added, removed or
renamed.

- **A platform written with its section range and no space is read as its track**:
  Hamburg Hbf's "7A-D" is a track in `get_train_departures` ("platform 7A-D" in
  English, "Gleis 7A-D" in German) and on the station board, where such a row used to
  fall through as plain text.
- **A departure no longer takes the destination or the delay of another departure
  of the same line**, and a town's station stays apart from a district of it.
- **Translated motorway and place maps speak their own language**: a map mark's name
  is the row's own name, never a German label, and the position on a motorway page's
  "around you" map can be tapped.
- **The header of a translated page keeps a place's name untranslated**, and the
  connect pages in Russian, Ukrainian, Bulgarian and Serbian no longer leave the word
  "ID" in English.
- **Pages without a script keep their page styles.**
- **The place echo names the server's place from the first render.**
- **The OpenStreetMap streets note in `viafrei://attribution` no longer says the maps
  draw motorways.**
- **Ledger texts never keep an address**: errors and notes are masked before they are
  cut.

### Added (server 2.4.4-2.4.9)

- **Live departures in fourteen more regions.** DELFI's fourteen regional SIRI ET
  feeds give `get_departures` and the departure cards on viafrei.de a live delay,
  "on time" or a cancellation for buses, trams and the U-Bahn as well as trains. One
  figure per departure, from the feed whose call agrees with where the departure is
  going, and every feed that carried it credited. Since 2.4.5.
- **VBN's Connect timetable and realtime for Niedersachsen and Bremen** (CC BY 4.0)
  answer on the departure boards, kept apart from DELFI's share-alike feeds and
  credited under their own lines. Since 2.4.5.
- **Traffic strategies.** Lower Saxony's traffic strategies (DVL-NI, since 2.4.4) and
  the Autobahn GmbH's strategic routes for Bayern (shown since 2.4.7) join its
  national strategic routing in `check_autobahn_traffic`, `check_road_status` and the
  road card, each called what its publisher calls it and shown only while switched.
- **A traffic light and a map for every place** on viafrei.de: the motorway pages'
  rule applied to the place's own cards, every reason linked to its row and marked on
  a map of the place, one light per place. The map marks parking, charging,
  stations and the DWD warning ring by kind, each mark a link to its row.
- **OpenStreetMap streets on the maps.** The place, station and motorway maps draw
  streets as thin lines under their marks, with their own ODbL credit and our offer
  of the street database. Since 2.4.7.
- **A site search that finds what you type**: districts, postcodes and streets,
  points of interest by name (2.4.8), and a street with a house number typed without
  a town (2.4.9). An address you pick heads the page with the address.
- **Station pages for every railway station**, 6,513 of them, including the
  stations DB's directory does not list, with board filters (mode, departures or
  arrivals, platform, destination, time, disruptions, step-free), every lift and
  escalator, the place cards and traffic light around the station, and a home-page
  block of the stations most affected now.
- **Police and Land traffic messages in the page's language** on viafrei.de,
  machine-translated on our own server, labelled as ours and with the German
  original beside them. Baden-Württemberg's messages stay German only.
- **Your language, once**: a visitor arriving on a German page is sent to the same
  page in their browser's language, and a choice in the language menu ends the
  switching. The connect page gives every assistant its steps, links its official
  guide and says how each was checked.

### Fixed (server 2.4.4-2.4.9)

- **Road entries name their junctions in the direction of travel**, and a lorry park
  whose publisher gives a placeholder for its name is not given that as its name.
- **A guidance to the trade-fair car parks is never called a detour.**
- **Faster answers.** Departures read the newest call per feed instead of hours of
  readings; the charging search reads the place register once for a place
  question; the charging radius search, the lorry restrictions by place and the
  road read for a place answer sooner; a place page's cards no longer wait for
  each other.
- **A station page is never an error because one part is slow**: that part loads in
  place, and a motorway page is no longer slow when its cache is renewed.
- **A station board's split train is one row, arrivals carry their own platform,
  and only a real track number stands under "platform".**

### Bridge

- **README and SOURCES.md describe server 2.5.0** (#166): a "New in the 2.5 line" box,
  one answer captured from server 2.5.0 on 2026-10-29 (Hamburg Hbf, the RE1's "7A-D"
  read as a track), and SOURCES.md compared again with `viafrei://attribution`: the
  same 262 rows as at 2.4.9, the streets note reworded. No code change.
- **README and SOURCES.md describe server 2.4.9.** The README's "New" box covers
  the server releases 2.4.4 to 2.4.9 (live departures from DELFI's fourteen regional
  SIRI ET feeds and VBN's Connect, the traffic strategies of Bayern and Lower Saxony,
  the place traffic light and map, the streets on the maps, the site search, the
  station pages for every railway station, translated traffic messages on the site)
  and gained one answer captured from server 2.4.9 on 2026-10-29; the five answers
  from 2.4.3 were asked again and answer in the same shape. The connect steps follow
  the connect page of 2026-10-28. SOURCES.md was compared row by row with
  `viafrei://attribution` as served by server 2.4.9: 262 sources, three more than at
  2.4.3, two moved from planned to held, one line changed, and a section on the
  streets the site's maps draw. No code change.

## [2.4.9] - 2026-10-29

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.4.9 while the registry's latest is 2.4.8, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string and the capture date moved.

## [2.4.8] - 2026-10-28

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.4.8 while the registry's latest is 2.4.7, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

## [2.4.7] - 2026-10-28

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.4.7 while the registry's latest is 2.4.6, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

## [2.4.6] - 2026-10-28

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.4.6 while the registry's latest is 2.4.4, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string and the capture date moved.

## [2.4.4] - 2026-10-27

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.4.4 while the registry's latest is 2.4.3, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

## [2.4.3] - 2026-10-27

**Road entries that say where, which way and when, charging by operator and power band, truck-parking occupancy, and a page for every station.**
The package matches the server's 2.4.3 and covers the server releases 2.4.0 to
2.4.3. 2.4.0 was published here as a plain mirror, so what it brought is described
here as well. No tool, prompt or resource was added, removed or renamed.
`find_charging_station` gained two optional arguments, four tool descriptions
changed, and the server's instructions gained one sentence (all below).

### Changed (tool surface)

- **`find_charging_station`** takes two new optional arguments: `operator` (a
  charge-point operator brand as a person names it, "IONITY", "EnBW", "Tesla",
  "Aral pulse"; spellings of one brand match together, and sites whose source names
  no operator are left out) and `max_power_kw` (1-1000, never below `min_power_kw`;
  with it a band such as 50 to 149 kW is one question). The description names the
  filters, and the structured result gains `sitesMatching` beside `sitesInRadius`.
- **`get_train_departures`** says its board also lists the station's U-Bahn and
  trams, and sends a question about one bus, tram or U-Bahn line to
  `get_departures`.
- **`check_autobahn_traffic`** and **`find_roadworks_ahead`** say their entries carry
  the place, the impact and map links.
- **The server's instructions** add: truck-parking occupancy from the Toll Collect
  SID is given only after the user accepts ViaFrei's terms of use, section 2, in the
  question the client shows (MCP elicitation); never accept on the user's behalf.

### Added (server 2.4.0-2.4.3)

- **The entry.** Every jam, closure and works site in `check_autobahn_traffic`,
  `check_road_status` and `find_roadworks_ahead` carries an `entry` object: `where`
  (the junction pair, the nearest town and Land), `direction`, `when` (and whether it
  runs now), `impact` (full closure, lanes, hard shoulder, ramp), `what` (the work in
  plain words) and `maps`. A project name is never given as the place, and a plan with
  several windows is said by the first that has not ended.
- **Interchanges.** `get_train_departures` lists a station's U-Bahn, Stadtbahn and
  trams from the timetable, with realtime where the feed reports it, and every line
  that calls there.
- **Rail replacement buses** are labelled as such in both departure tools and in the
  data (`replacementBus: true`).
- **Truck-parking occupancy of the motorway rest areas** from Toll Collect's
  Stellplatz-Informationsdienst, in `find_parking`, behind MCP elicitation: the
  figures follow only when the user accepts ViaFrei's terms of use, section 2. A
  client without elicitation gets the lorry parks without the figures and is told
  why. Every figure carries its condition sentence.
- **New parking sources:** the car parks of Konstanz and Wiesbaden with live
  occupancy, and the lorry park at Autohof Thiersheim on the A93.
- **Parking as published.** Every figure as the operator publishes it, with the
  operator's own status beside it and a status dot; a figure that cannot be right is
  said to be implausible; a reading the publisher stopped updating is "last
  reported" with its time.
- **On viafrei.de:** a page for every railway station in DB's directory (departures,
  arrivals, platforms, lifts per platform, interchange lines, alerts, parking and
  charging at the door) and for the motorway exits; cards that refresh in place and
  page through long lists twelve entries at a time; a topic filter on the home; the
  charging filters on every charging card; the terms of use at
  [viafrei.de/en/terms](https://viafrei.de/en/terms). Place, station and exit pages
  are open to every crawler, and fuel prices are fetched by the reader's browser,
  never carried in a page's HTML.

### Fixed (server 2.4.0-2.4.3)

- **One entry, said once.** Two copies of the same works site, or a publisher's text
  repeating itself, are one line; a works measure no longer repeats the stretch its
  place names.
- **One record, one answer.** `find_roadworks_ahead` no longer says "full closure"
  beside a lane line that says one lane of three is closed.
- **A strategic rerouting's id** in a structured result is now a stable public id.
- **Dates in another year** say their year, so a window begun a year ago is never
  read as running now.

### Bridge

- No code change in the relay. The shipped snapshot, API.md and the README's tool
  list were re-captured from server 2.4.3. The README gained five answers captured
  from server 2.4.3 on 2026-10-27 and a section on the station and exit pages, and
  SOURCES.md was compared row by row with the server's register (259 sources, eight
  more than at 2.3.23) and gained a section on the terms that come with the
  truck-parking occupancy.
- **The 2.4.1 and 2.4.2 proposals were closed unmerged**, superseded by this one.

## [2.4.0] - 2026-10-25

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.4.0 while the registry's latest is 2.3.23, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

## [2.3.23] - 2026-10-25

**Roadworks for Hessen and North Rhine-Westphalia, the motorway's short-notice works, four more charging operators, and MCP error codes as the specification writes them.**
The package matches the server's 2.3.23 and covers the server releases 2.3.19 to
2.3.23. 2.3.20 was published here as a plain mirror, so what it brought is described
here as well. No tool, prompt or resource was added, removed or renamed, and no
argument changed. Two tool descriptions changed (below), and the server's answers to
malformed requests now carry the error codes the MCP specification assigns.

### Changed (tool surface)

- **`check_road_status`** and **`find_roadworks_ahead`** name two more Länder for
  Bundes- and Landesstraßen: North Rhine-Westphalia and Hessen. The short form now
  reads "NI, NW, HE, BW, MV, SN, TH", and the `road` argument's description lists
  Nordrhein-Westfalen and Hessen beside the others. The argument's pattern and every
  other field are unchanged.

### Changed (protocol and results, server 2.3.19-2.3.23)

- **Error codes follow the specification.** A request whose `params` fail the
  method's schema is `-32602 Invalid params`; a resource that does not exist is
  `-32002 Resource not found`; a POST body that is JSON but not a JSON-RPC message
  (an `"id": null`, no `jsonrpc` member, a method that is not a string) is
  `-32600 Invalid Request`. A client that matched on the older codes should match
  on these.
- **`logging/setLevel` is honoured.** The server's own warnings
  (`notifications/message`, for example about stale data) reach a client only at or
  above the level it asked for.
- **An unsupported method is `405 Method Not Allowed` with an `Allow` header** on
  `/mcp`, instead of a 404, and a HEAD never touches a session.
- **Ids in results are public ones.** Every field of a structured result that names
  a source or a row carries an id that is stable and documented (the
  `viafrei://attribution` ids for sources); no field was removed or renamed, only
  values changed.

### Security (server 2.3.22)

- **A refused `Origin` or `Host` is answered 403 on every MCP request, before any
  session is looked up**, as the Streamable HTTP transport's security warning
  requires.

### Added (server 2.3.19-2.3.23)

- **Roadworks in Hessen and North Rhine-Westphalia off the motorways.** Hessen
  Mobil's works on Bundes-, Landes- and Kreisstraßen and the Landesbetrieb Straßenbau
  NRW's works on Land, federal and district roads answer `find_roadworks_ahead`,
  `check_road_status` by road and by place, and the place cards on viafrei.de. "B49"
  now answers with fourteen sites in Hessen for the coming week.
- **The Autobahn GmbH's short-duration works (AkD).** Plans for the next days, such
  as a lane closed for one night, answer `find_roadworks_ahead` and `check_road_status`
  with the windows the publisher states ("planned 2026-10-24 20:00–2026-10-25 05:00",
  "per the plan now …"), a series of nights as separate windows. They are never said
  to have begun, never counted as a closure and never colour the traffic light, and
  every answer carrying one shows the publisher's note that such plans change at
  short notice.
- **The Autobahn GmbH's strategic routing.** When the Autobahn GmbH switches a
  strategic detour on, `check_autobahn_traffic`, `check_road_status` and the motorway
  page say so, as the Autobahn GmbH's recommendation and never as a route of ours.
  Most of the time no strategy is switched and nothing is said.
- **Four more charging operators, with live availability:** eliso (79 sites),
  ELU Mobility's charging park at Krautheim (26 points up to 400 kW), TC-Backend
  (CC0 1.0) and Chargepool (ENERANDO Technologies). A charge point published twice,
  by its operator and by a regional portal, answers once.
- **Backup feeds.** Five more feeds stand behind sources already shown (police
  traffic messages for NRW and Hamburg, planned works in Mecklenburg-Vorpommern, the
  per-lane traffic state in NRW). A message two of them carry is shown once,
  crediting every source that carried it.
- **Motorway pages on viafrei.de** gained search as you type, the towns along the
  route with their official websites, a crossings card whose interchanges link to the
  other motorway with its own traffic light, a freshness sign on every panel, and
  Land and Kreis borders on the zoomed maps (BKG VG250). See the README's
  [Motorway pages](https://github.com/mavrovde/viafrei-mcp#-motorway-pages).

### Fixed (server 2.3.19-2.3.23)

- **Clock-change Sundays.** A departure before 03:00 on the two Sundays the clocks
  change, and a reading stamped in the hour that happens twice in October, are the
  instants the publisher meant.
- **One works site published by two feeds is one line**, and contractor contact
  clauses are cut from road texts.
- **A motorway panel whose read failed** says so, instead of "nothing reported".

### Bridge

- No code change in the relay. The shipped snapshot, API.md and the README's tool
  list were re-captured from server 2.3.23. The README's examples were refreshed with
  answers captured from server 2.3.23 on 2026-10-25, and SOURCES.md was compared row
  by row with the server's register (251 sources, fourteen more than at 2.3.18).
- **The 2.3.21 and 2.3.22 proposals were closed unmerged**, superseded by this one:
  each listed the changed descriptions without saying what they meant, and the
  release-notes gate refused to write a page from such a block, which failed CI.

## [2.3.20] - 2026-10-24

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.3.20 while the registry's latest is 2.3.19, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

## [2.3.19] - 2026-10-24

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.3.19 while the registry's latest is 2.3.18, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string and the capture date moved.

## [2.3.18] - 2026-10-24

**A motorway watch now reports jams, weather warnings come in the DWD's own English, and every credit line says "Source".**
The package matches the server's 2.3.18 and covers the server releases 2.3.14 to
2.3.18. Nothing was published here between 2.3.13 and 2.3.18, so what those releases
brought is described here. No tool, prompt or resource was added, removed or
renamed. One tool gained an optional argument and its description changed, and the
server now introduces itself with the ViaFrei brand line (below).

### Changed (tool surface)

- **`watch_situation`** watches jams on a motorway. A `road` watch takes the new
  optional `condition.events`: `["jams"]` reports a jam the Autobahn GmbH or the police
  report appearing or clearing, `["restrictions", "jams"]` reports both, and the
  default stays closures, roadworks and restrictions. "Sag mir Bescheid, wenn sich auf
  der A7 ein Stau bildet" now opens a watch instead of being declined. On a road that
  is not a motorway, and for a `place` watch, the answer still says that only closures
  and restrictions are watched. `condition.event: "reopen"` now covers a jam clearing
  as well as a restriction.
- **The server's `initialize` answer** carries a title and a description in
  `serverInfo`: "The German Real-Time Mobility Context Platform for AI", followed by
  the pitch "ViaFrei gives AI assistants real-time awareness of Germany. Trains and
  buses, traffic and roadworks, fuel, charging, parking and weather. One MCP. No API
  key. No sign-up." The instructions now open with "ViaFrei gives AI assistants
  real-time awareness of Germany" and separate the live data from the reference data
  (places, addresses and the driving rules).

### Changed (package)

- **The npm description, the MCP Registry entry and the README open with the brand
  line**, "The German Real-Time Mobility Context Platform for AI". No code changed in
  the bridge itself.

### Added (server 2.3.14-2.3.18)

- **Weather warnings in the DWD's own English.** With `language: "en"`,
  `check_weather_warnings` shows the DWD's own English text of each warning,
  unaltered and under "Quelle: Deutscher Wetterdienst", where the DWD publishes one.
  On viafrei.de, where the DWD has no English text and on the other twenty
  languages, the weather card shows the official German text, verbatim and labelled
  as the binding original, beside our translation, labelled as ours, under
  "Datenbasis: Deutscher Wetterdienst, bearbeitet (Übersetzung)". The translation is a
  fixed table of the DWD's own sentences: numbers and units are copied as they are,
  and a sentence the table does not hold is shown in German only, never guessed.
- **Lifted low-emission zones.** The zone list follows the Umweltbundesamt's list of
  2026-10-22: 35 zones in force and 23 lifted. `get_driving_rules` and
  `describe_location` say "the Umweltzone Hannover was lifted on 22.02.2024 according
  to the Umweltbundesamt; no plaque is needed there any more", and the place card on
  viafrei.de says the same in every language instead of "no zone".

### Changed (server 2.3.14-2.3.18)

- **Every credit line opens with "Quelle:" or "Source:"**, and a result's purpose or
  condition note opens the answer text as well as `_meta`, so a smaller assistant no
  longer drops either.
- **A road answer with a source it could not read says so.** If one of the road
  sources of `check_road_status` cannot be read, the answer keeps every other
  source's entries, names the missing one ("Not read: … — the read failed just now")
  and lists it under `unavailableSources`. The first line then says "no reports from
  the sources that were read", never an all-clear.
- **Source ids, not internal keys.** Every field of a structured result that names a
  source now carries the id that `viafrei://attribution` and `_meta.sources` use. Row
  ids of `find_roadworks_ahead` are opaque and stable from call to call. No field was
  removed or renamed; only values changed.
- **`find_roadworks_ahead`** names the signed detours of Straßen.NRW among the sources
  it read for a place in North Rhine-Westphalia.

### Fixed (server 2.3.14-2.3.18)

- **Watches notify.** The server now checks every open watch once a minute.
- **Road answers**: the sections of one measure are one line, a one-sided or
  alternating closure is a restriction, and a closed footway or cycle path is not a
  road closure.
- **Places**: a street plus a town never answers from another town, a district
  qualifier picks the town inside it, a DB name with brackets finds its stop, and a
  town keeps its own municipality key, so roadworks for Bochum no longer name
  Dortmund's city feed. A city's feed answers only for its own city.
- **`find_parking`** leaves out car parks OpenStreetMap tags as private, customers
  only or permit only.
- **Charging**: a site named only by an operator code is named by its address, and the
  charge points of one site that differ only in their momentary status are one line
  ("3 of 4 free").
- **`stop_watch`** finds a watch under every spelling it was opened with.
- **viafrei.de** stays up under heavy crawling, and people and MCP clients are not
  slowed.

## [2.3.13] - 2026-10-22

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.3.13 while the registry's latest is 2.3.12, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

## [2.3.12] - 2026-10-22

**A traffic light for every motorway, what a rest area has, and train boards that say why they are empty.**
The package matches the server's 2.3.12 and covers the server releases 2.3.3 to
2.3.12. 2.3.3, 2.3.5 and 2.3.7 were published here as plain mirrors, so what they
brought is described here as well. No tool, prompt or resource was added, removed
or renamed. One tool gained an optional argument, and three tool descriptions
changed (below).

### Changed (tool surface)

- **`check_autobahn_traffic`** opens each motorway with a traffic light (Ampel):
  "A7 — traffic light red: full closure (and 156 more reasons)." The description
  now says that "is the A7 clear?" belongs here, while "is it open or closed?" stays
  with `check_road_status`. A named city street is said to be not held, with no call.
- **`check_road_status`**: the description says the other half of the same split.
  Open, closed, "gesperrt" or passable, even right now, and Stau in a town are
  answered here. A motorway's "frei?" and its jams go to `check_autobahn_traffic`.
- **`find_parking`** lists, for each site, the amenities its own publisher states:
  WC, shower, restaurant, snack bar, café, shop, fuel, charging, drinking water,
  picnic area, playground, wifi, security, accessible toilet, or "not reported".
  The new optional **`facilities`** argument (one to five of those names) keeps only
  the sites whose publisher states all of them: "Rastplatz mit Dusche an der A7"
  is `road: "A7", facilities: ["shower"]`. An amenity nobody stated is unknown,
  not absent, and the answer says how many sites state any at all. What
  OpenStreetMap shows within 300 m (500 m in a city), and public chargers near a
  site, are listed beside it in a block of their own with their licence line.
  They never count as the site's own, and never satisfy the filter.

### Added (server 2.3.3–2.3.12)

- **The traffic light, one national rule.** Red for a closure of the carriageway,
  a jam of 30 minutes or more, a safety message (a wrong-way driver, people or
  objects on the road), a DWD warning of level 3 or above, or a closed bridge.
  Yellow for a shorter jam, roadworks, a lower warning, slippery roads in the
  road-weather forecast, a closed ramp, or a source we cannot see right now. Green
  only when every source is current and reports nothing, and even then the answer
  says it is no guarantee of a clear road. Each reason names its source. Roadworks
  and closed ramps are grouped ("11 × a junction ramp closed"). The structured
  result keeps the full count in `reasonsTotal` and `reasonCounts`. Police and Land
  traffic messages are read for every Land that publishes them.
- **A jam says what a driver needs**: where it ends, roughly how long it is, since
  when, whether it is growing (from at least three readings in 30 minutes), the
  cause and the publisher's detour where given, and the total delay per direction.
- **Empty train boards explain themselves.** When `get_train_departures` finds no
  train of the type asked, it says whether the DELFI timetable lists none either,
  and names a rail replacement bus near the station when the timetable files one.
  It does not judge ICE or IC from the timetable, which names no product for
  long-distance trains, and says so. When DB's board cannot be read and no live
  feed answers, the next train in the DELFI timetable answers instead of an error,
  marked as planned times. New optional result keys: `timetableTrains`,
  `nextReplacementBus`, `timetableReadBounded`, `timetableInWindowAtLeast`,
  `timetableJudgesCategories`.
- **Punctuality in Niedersachsen and Bremen from VBN.** Where DELFI's trips in a
  region are mostly untimed, `check_transit_disruption` takes the share it covers
  from VBN's own live feed. It says that share is not Land-wide and credits VBN
  alone.
- **Motorway pages on viafrei.de** grew a lot; see the README's
  [Motorway pages](https://github.com/mavrovde/viafrei-mcp#-motorway-pages). Each page has the traffic light,
  one card per kind with checkboxes (and `?show=` in the address), amenity
  filters on the parking card, and "around you" within a chosen radius of your
  rounded position. They also show police and Land messages along the road,
  Schleswig-Holstein's bridge states, signed detours, Brandenburg's border
  crossings and the lorry networks of SEVAS and ivm.
- **The site speaks 22 languages.** French, Spanish, Italian, Portuguese, Dutch,
  Danish, Polish, Czech, Slovak, Hungarian, Croatian, Serbian (Cyrillic),
  Lithuanian, Latvian and Greek joined the seven before. Every address uses the
  same English route words after the language token, and "autobahn" in every
  language (`/fr/autobahn/a7`, `/de/place/muenchen`). Every old address answers
  with one redirect to its new one.

### Fixed (server 2.3.3–2.3.12)

- **A qualified place answers in that Kreis**: "Bennewitz, Landkreis Leipzig" is
  Bennewitz, never a Leipzig district of a similar name. A bare name shared by
  towns of a similar size asks which one, and a landmark is looked up as itself.
- **"Koeln Hbf" finds Köln Hbf**: a stop not found as written is tried again
  under its umlaut spelling.
- **A station named like towns in another Land names its Land** on the board's
  first line ("Sennfeld (Baden-Württemberg)").
- **Road entries carry no internal markers** from the federal roadworks feed, and
  a length reads "9.9 km".
- **A service alert on a line is placed in the Länder of the agency that runs
  it**, not in every Land of its network.
- **The parking amenities of sites loaded earlier** are read from the data
  already held, so older sites are not left at "not reported".

### Bridge

- No code change in the relay. The shipped snapshot, API.md and the README's tool
  list were re-captured from server 2.3.12. The README's examples were refreshed
  with answers captured from server 2.3.12 on 2026-10-22. SOURCES.md was compared
  row by row with the server's register (237 sources, unchanged in number).
  Berlin's park-and-ride sites now answer.
- **The publish verifier waits for npm properly.** npm makes the version
  document, `dist-tags.latest` and the tarball visible at different moments, so
  `scripts/verify-published.mjs` now polls all three, inside one shared deadline,
  and a failure says what the last read saw (#141).

## [2.3.7] - 2026-10-21

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.3.7 while the registry's latest is 2.3.5, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

## [2.3.5] - 2026-10-21

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.3.5 while the registry's latest is 2.3.3, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

## [2.3.3] - 2026-10-21

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.3.3 while the registry's latest is 2.3.2, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string and the capture date moved.

## [2.3.2] - 2026-10-20

**Answers that name the place they used, one line per place, and faster lookups.**
The package matches the server's 2.3.2 and covers the server releases 2.3.0 to
2.3.2, which are fixes from a 1,000-question test round. No tool, prompt or
resource was added, removed or renamed. One tool gained an optional argument.

### Changed (tool surface)

- **`watch_situation`**: a road or place watch reports closures and restrictions,
  not jams, and the description now says so. The new optional `request` argument
  carries the person's own words. A watch asked for a jam alone opens nothing and
  says why; a mixed request opens the watch and says what it does not cover.

### Fixed (answers)

- **The place used is named.** When a place, station or stop was matched under
  another spelling or name ("Munich", a typo), the answer's first line says which
  place it answered for. English and French names of the large cities and the
  Länder resolve.
- **Every label offered in a which-one list resolves** when it is handed back,
  in one call. A junction label ("AS Cloppenburg (A1)") is read on its road.
- **One place, one line.** The same charging site, works site or car park from two
  feeds within 50 m is one line, and every feed is credited.
- **No all-clear for a road we hold nothing on.** A motorway number that exists
  but has no stretch with us, or one that does not exist, is refused with the
  nearest real numbers.
- **Each source carries its own "as of" time**, the headline takes the newest live
  one, and a source that has stopped publishing is flagged.
- **Public names, not internal ids**: a low-emission zone by its city, postcodes
  with their leading zero, no record numbers in road entries.
- **Copy**: real plurals, the formal "Sie" in German, no German words in English
  answers except quoted provider text, relative dates counted from today in Berlin.
- **Roads**: closures are counted by what is closed (a footway or one lane is a
  restriction); in a dense city the headline gives the count within 3 km first;
  roadworks by place also ask the Land roadworks feeds.
- **Places**: a city district never carries another Land; an address that is not found
  says whether the town or only the street is missing from the map, and suggests
  similar streets.
- **Transit**: an empty departure board names the next departure; a Land whose
  service alerts have gone silent says since when; train lines read "S2", not "S S2".
- **Charging**: a site whose name says it is private is not listed; an ended source
  yields to a current one at the same place.
- **Speed**: city lorry restrictions answer in well under a second (was about 6 s),
  weather warnings for a place are found faster, and the street suggestion reads
  the nearest addresses first.

## [2.2.14] - 2026-10-20

**Hamburg's street detail, lorry rules for more cities, step-free platforms and English summaries.**
The package matches the server's 2.2.14 and covers the server releases 2.2.7 to
2.2.14. No tool, prompt or resource was added, removed or
renamed, and no parameter was added. Four tool descriptions and the argument descriptions of
three more changed (below); an error result now carries a reason code.

### Changed (tool surface)

- **`check_road_status`**: the description and the `road` argument name the
  coverage the tool really has: Land roads in NI, BW, MV, SN and TH, federal roads
  there and in SH, BY and BE. `horizon_days` is now counted through the last day
  meant, both included (1 for today or tonight, 2 for tomorrow, this weekend
  through Sunday). `vehicle` lists Frankfurt RheinMain beside NRW and Bremen.
- **`find_roadworks_ahead`**: the same derived coverage list ("NI, BW, MV, SN or
  TH (BY: B only)") in the description and the `road` argument.
- **`check_station_facilities`**: also answers a tram, U-Bahn or bus stop named
  with its city ("Stuttgart Charlottenplatz") from its step-free survey, and points
  to `get_departures` for a stop's departures.
- **`watch_situation`**: a `region` key may be a name ("Hamburg", "Landkreis
  Fulda"), resolved the way `check_transit_disruption` resolves a region, or an
  AGS key as before.
- **`find_cheapest_fuel`, `find_fuel_station`, `find_hydrogen_station`**: say that
  no source here holds LPG/Autogas or CNG, instead of sending a person to another
  fuel tool.
- **Error results**: every tool error carries `_meta.errorCode`, one of
  `invalid_input`, `not_found`, `out_of_coverage`, `unavailable`, `limit_reached`,
  `timeout` or `internal`. A tool name the server does not have is answered with
  the closest real names, also after a client's namespace prefix.

### Added (server 2.2.7–2.2.14)

- **Hamburg, street by street.** A place answer from `check_road_status` names the
  numbered motorway detours the city signs nearby (signs 460/455), as signage
  context and never as a route; counts the signal installations within 500 m at
  junctions and at pedestrian crossings, and at how many a bus registration is set
  up; and gives the quarter-hour counts of the city's counting sites per
  cross-section and direction, as a volume and never as a jam. `find_parking` lists
  the city's on-street bays with their rules, hours, maximum stay and counts (never
  an occupancy) and the places the city keeps for coaches. A lorry question names
  the network for oversize and heavy transport, with the note that it is an aid for
  the permit application and no permit.
- **Lorry restrictions for more cities.** Stadt Köln's lorry network and its
  height and weight limits, per direction where the city says so; Dresden's lorry
  ban zone (over 3.5 t, sign 253, with the additional sign quoted) and lorry
  priority routes, with a note that a ban is information and not legal advice; and
  ivm's lorry priority network and lorry signs for Frankfurt RheinMain, under the
  credit ivm's terms prescribe and with the ODbL offer for the network.
- **Step-free platforms.** `check_station_facilities` lists each platform of a DB
  station: step-free, wheelchair access, platform height, tactile guidance and
  level boarding, from DB InfraGO's station inventory. Dresden's stop register now
  answers, and in Frankfurt am Main the answer names the traffic signals near a
  stop that have an acoustic signal for blind pedestrians.
- **Low-emission zones of Essen and Bochum**, from each city's own boundary, by
  place in `get_driving_rules` and `describe_location`.
- **English summaries.** With `language: "en"`, each entry of `check_road_status`,
  `check_autobahn_traffic`, `find_roadworks_ahead` and `check_transit_disruption`
  carries a `gist`, built only from fields the server parses. The publishers' words
  stay quoted in German and labelled as such.
- **More context around a place**: Brandenburg's road border crossings to Poland,
  Karlsruhe's winter-service streets, Schleswig-Holstein's signed detour routes with
  their extra distance and last day, Aachen's pedestrian-zone entrances with their
  delivery hours, München's loading and delivery bays (a sensor is named as fitted,
  its reading is not published), and what Berlin's counting sites usually count in
  this hour, from a past month's median and said as such.
- **Parking**: Kiel's car parks and P+R sites, Frankfurt's disabled-badge bays, and
  the fee and time limit of the Karlsruhe region's lorry bays.

### Changed (server 2.2.7–2.2.14)

- **smartlab's charging publications ended.** The publisher ended its ladenetz.de
  and ladebusiness feeds on 2026-10-19. Their sites that no other feed carries
  answer with place, plugs and power only, dated and with no status, through
  17 Nov 2026, and then stop. A live feed that has only answered "unchanged" for
  far longer than its rhythm is no longer treated as current.
- **Two publishers' low-emission-zone polygons are one zone only when they share
  at least half of the smaller one's area**, so a sliver of a neighbouring city's
  zone no longer decides the answer.

### Fixed (server 2.2.7–2.2.14)

- **A long answer is cut at a whole line**, so a detour line keeps its closing
  words, and one bay is "1 bay".
- **One police message carried by two feeds is one line**, credited to both, and a
  closure published once per direction is one line marked "both directions".
- **A works in phases shows its current phase**, with the whole measure's end
  named as such, in the line and in the English gist.
- **A city tram or U-Bahn stop named with its city is that stop**, not the nearest
  railway station or a stop of the same name elsewhere.
- **Rostock's service alerts are placed where their lines run**, so
  `check_transit_disruption` answers Rostock and Mecklenburg-Vorpommern with them.
- **A Kiel "Parkplatz" is no longer called a car park building**, and a site with
  no name of its own is located by its direction from the place asked about.
- **Dresden's lorry layers and step-free stops load again**: the city's server ends
  its compressed answers early, and the server now reads them as a browser does,
  while a body that was really cut off is still refused.
- **Fuel prices are kept warm again** in the big cities and along the motorways.
- **A city file whose host answered with an error is asked again within the hour**,
  not the next day.
- **A counted-traffic profile older than 24 months is never called usual.**
- **`prompts/get` reads "EN", "English" and similar spellings as the choice they
  mean**, and a blank field as not given.
- **`viafrei://attribution` and `viafrei://coverage` describe each share-alike
  database by what it holds**, not by an internal name.
- **The legacy `/sse` door is tested to answer exactly as `/mcp` does.**

### Bridge

- No code change: the bridge relays the server's catalogue as before. The shipped
  snapshot, API.md and the README's tool list were re-captured from server 2.2.14.
  README and SOURCES.md describe the new sources, with nine answers captured from
  server 2.2.14 on 2026-10-20; SOURCES.md was compared row by row with the server's
  register (237 sources).

## [2.2.6] - 2026-10-19

**Lorry routes, city roadworks and the measured traffic of Hamburg and Bonn.**
The package matches the server's 2.2.6 and covers the server releases 2.2.4 to
2.2.6. No tool, prompt or resource was added,
removed or renamed. Nine tools changed: three gained parameters, one gained a
value, one parameter reaches more data, and four descriptions changed (below).

### Changed (tool surface)

- **`check_road_status`: a `vehicle` parameter.** `"long_lorry"` with a road says
  whether the road is in the long-lorry positive network, and with a place, which
  network roads are near it. `"lorry"` with a place lists the height, weight and
  width limits and the lorry bans within 5 km. Leave it out for closures and
  roadworks, as before.
- **`check_autobahn_traffic`: `place`, `lat`/`lon` and `radius_km`** (1–100,
  default 25). With a place, each road's events within the radius come first,
  nearest first, and the headline counts them with the road-wide total beside
  them. `limit` now puts each road's most important item first, in the order you
  listed the roads, so every road with something in force is on the first page.
- **`get_driving_rules`: `place` or `lat`/`lon`** checks a point against the
  published low-emission-zone boundaries: inside, outside with the distance, or
  unknown.
- **`find_parking`: `kind: "disabled_badge"`** lists the on-street bays reserved
  for a disabled parking permit, where a city publishes them, with the sensor's
  state.
- **`find_roadworks_ahead`**: `place` now reaches the city and Land roadworks held
  by point within 3 km, not only Hamburg's.
- **Descriptions**: `describe_location` also names any low-emission zone;
  `find_place` gives the official key (AGS/RS) only in the structured result;
  `find_address` says what business is at an address, never who lives there;
  `check_transit_disruption` counts trips that skip a stop apart from trips that
  are cancelled.

### Added (server 2.2.4–2.2.6)

- **Lorry routes.** BASt's extract of the long-lorry network for the whole
  country, and Hamburg's dated field-trial network. NRW.Mobidrom's SEVAS
  restrictions and priority routes for the towns of North Rhine-Westphalia, with
  the ODbL offer for that database on every answer that uses it. VMZ Bremen's
  clearance heights and weight limits, quoted in the publisher's own words. BASt's
  and Bremen's conditions of use travel with each answer as `_meta.conditionNote`.
  A place no publisher covers is answered as "no data", which is not a clearance.
  The ivm data for Frankfurt RheinMain is built but held back, and nothing of it is
  shown yet.
- **City and Land roadworks from the open portals**: Kiel, Schleswig-Holstein,
  Brandenburg, Freiburg, Karlsruhe, Frankfurt, Berlin, Duisburg, Aachen, Ingolstadt,
  Köln (as permits), Münster, Dortmund, Stuttgart and München. One works is shown
  once, with every feed that carries it credited. München's answers carry the
  city's sentence that it records works mainly in the inner districts and on main
  roads.
- **Low-emission zones by point**: the boundaries Berlin, Aachen, Duisburg and
  München publish, and the Umweltbundesamt's register of all 73 zones where no city
  publishes one.
- **Measured traffic state of Hamburg and Bonn** in a place answer of
  `check_road_status`, in each city's own class names, only while the reading is
  under 30 minutes old.
- **Dortmund's street sensors**: free disabled-badge bays, and whether the bay
  beside a charge point is free.
- **Punctuality failovers**: VRN's realtime feed (Rhein-Neckar and Rhein-Nahe,
  buses and trams) and VBN's (Bremen and Niedersachsen) answer
  `check_transit_disruption` where DELFI reported nothing or is stale. They are
  never added to DELFI's figures.
- **Step-free stops**: Baden-Württemberg's BFRK survey (1 104 stations and 14 065
  stops) and Münster's step-free bus stops in `check_station_facilities`, and a
  step-free line at the end of a `get_departures` board.
- **Hamburg's live charge-point status**, as a second source for points already
  held, and **MVV's typical regional-bus load** beside a departure, from MVV's
  passenger counts and labelled as typical, not live.

### Fixed (server 2.2.4–2.2.6)

- **A source that has stopped republishing is named in every answer that uses
  it**, with its age, instead of being passed off as current.
- **A place is named without its official key**, and an option in a list names its
  Kreis ("Neustadt am Rübenberge (Niedersachsen, Region Hannover)"). A part of a
  town is named as one ("Stadtteil von Hamburg").
- **A roadworks end date is never cut off**, and every quoted publisher text is
  shortened at a word boundary.
- **A skipped stop is a stop skipped, not a cancellation**: a trip counts as
  cancelled only when it serves none of its stops.
- **Chargers wholly out of order are listed last**, and a stale status says how old
  it is.
- **The road-surface forecast never shows a slot that is over.**
- **A house number "0" is no longer printed.** Two car parks of one name say which
  is which, and `find_nearby` lists the same car parks as `find_parking`.
- **"Freiburg Hbf" is Freiburg's main station**, not its centre, and DB station
  names are printed with spaces ("Frankfurt (Main) Hbf"). A stop name the publisher
  cut short is completed from the survey where the survey names it in full.
- **`find_nearby` no longer calls a junction of a dual-carriageway federal road a
  motorway junction.**
- **Fuel prices are kept warm in the big cities and along the motorways**, always
  behind every person's own request and within the key's limits.
- **The GeoNutzV lines name the current year** when the answer is made.

### Bridge

- No code change: the bridge relays the server's catalogue as before. README and
  SOURCES.md describe the new sources, with seven answers captured from server
  2.2.6.

## [2.2.3] - 2026-10-18

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.2.3 while the registry's latest is 2.2.2, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

## [2.2.2] - 2026-10-18

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.2.2 while the registry's latest is 2.2.1, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

## [2.2.1] - 2026-10-18

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.2.1 while the registry's latest is 2.2.0, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string and the capture date moved.

## [2.2.0] - 2026-10-17

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.2.0 while the registry's latest is 2.1.25, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

## [2.1.25] - 2026-10-17

**Ask your assistant first: viafrei.de opens on a live conversation, every example
is back with an examples page, and the place cards show the live data you could
not see before.** The package matches the server's 2.1.25 and covers the server
releases 2.1.19 to 2.1.25. No tool, prompt or resource was added, removed or
renamed. One parameter description changed (below).

### Changed (tool surface)

- **`find_charging_station`: `limit` counts places.** Records of one place within
  50 m that read alike were already one line; `structuredContent.sites` now holds
  one entry per place of the lines shown, with `siteIds` naming every record of that
  place. Several publishers file one car park as many records, so a count of
  "1349 charging sites" around Würselen counted records; it now counts 461 places.

### Added (server 2.1.19–2.1.25)

- **The home asks your assistant first.** The headline says to ask your AI
  assistant, and the first screen of a phone holds one live conversation (the
  question, the tool, today's answer with its time and sources) and a "Connect in
  one minute" button naming the clients the connect page documents, in all seven
  languages.
- **An examples page**, `/en/examples` (`/de/beispiele`): every example of the site
  by domain (transit, roads, parking, charging, more), each with its question, tool
  and answer, live where the server holds one and otherwise dated, plus a fuel
  section that links to the dated fuel examples. Every moment of the home asks its
  three questions again, and 31 of the 32 connect cards are back (one fuel card is
  retired under the fuel-price terms), all re-asked on production.
- **A road-sign design over every card type**: soft elevation, a question bubble and
  an answer bubble, and a card-and-assistant layout on desktop that stacks on a
  phone. Colours, shields, type and every corner radius are unchanged.
- **A place page can be opened by its name alone**: `/de/ort/koeln` now leads to
  Köln's page.

### Fixed (server 2.1.19–2.1.25)

- **Charging availability no longer falls behind**: feeds that had drifted hours or
  days behind their publisher answer with the newest publication, and a charger
  restated unchanged by a snapshot feed no longer reads "possibly out of date".
- **Departures name a long-distance train by its number**: "Fernzug" and the
  train's own number, where the board used to print the line ("Fernzug 28"). The
  product (ICE, IC) is not in the national timetable, so it is not invented.
- **An ambiguous station name offers the largest stations first**, and one train
  filed under two parts of a station is one row.
- **A road answer names the road classes nobody covers in that Land**: around
  Alsdorf, "no jams reported" no longer reads as an all-clear for North
  Rhine-Westphalia's federal and Land roads.
- **Fuel prices are fetched only when a person asks**, and one request answers every
  station within 25 km of that person; a repeated question comes back at once, and
  the last known price is shown with its time while a new one is fetched. No fuel
  answer is archived.
- **An assistant's connector reconnects by itself after a server restart**, instead
  of having to be removed and added again.
- **The place cards show the live data that was off every page**: when none of the
  three nearest chargers or car parks reports live, the nearest one in the same ring
  that does is shown fourth; a town's own lorry park is no longer hidden by a car
  park far away; and one charger is one row.
- **More roadworks are on the map**: Sachsen's and Thüringen's works keep the
  publisher's own point.
- **Faster large answers**: `check_transit_disruption` for a Land or a set of Kreise
  answers in about a second (Berlin 0.7–0.8 s, NRW 0.9–1.1 s, warm), and
  `find_charging_station` near a big city no longer runs out of time (München within
  10 km had taken 9.7 s).

### Bridge

- No code change: the bridge relays the server's catalogue as before.

## [2.1.22] - 2026-10-16

**One fuel request refreshes every station around a person, and the home never
loses a live block.** The package matches the server's 2.1.22; the tool surface is
unchanged. A fuel question refreshes every station within 25 km of the asked point
in one request, a repeated question comes back at once, and the home keeps its last
good copy of each live block when one is slow.

## [2.1.21] - 2026-10-15

**Every fuel answer lists the stations held, current prices or not.** The package
matches the server's 2.1.21; the tool surface is unchanged. Around a place the tools
and the site list every station we hold, with the last known price and its time
while a new one is fetched.

## [2.1.20] - 2026-10-15

**An assistant's connector reconnects by itself after a server restart.** The
package matches the server's 2.1.20; the tool surface is unchanged. A session lost
in a restart is now answered so that the client opens a new one by itself, instead
of the connector having to be removed and added again.

## [2.1.18] - 2026-10-15

**viafrei.de now shows what ViaFrei's own tools answer right now, beside the figures and under a place's cards.**
The package matches the server's 2.1.18. No tool, prompt or resource was added,
removed or renamed, and no tool description or input schema changed; this release is
about the website and the service's operation.

### Added (server 2.1.18)

- **Live answers on the home page.** The server asks its own read-only tools the
  site's example questions every 15 minutes, through the same handlers, result
  shape and attribution an assistant gets. The hero's motorway sign carries the
  live A8 answer, and the Autobahn, punctuality and charging figures each stand
  beside their question and the tool's live answer, with the tool's name, the
  data's time, a credit line per source with its licence link, and the result's
  conditions verbatim. A question is never shown without its answer, and no fuel
  price is ever asked for the site.
- **Live answers under a place's cards.** On a place page, and for the place the
  home page opens on, the warnings, roads, places nearby, charging and parking cards
  carry the answer for that municipality under their "ask your assistant" line,
  asked at the municipality's centroid, never at a visitor's position. Only a
  person's view asks; a crawler or a prefetch does not. The answers are held per
  municipality for at most 15 minutes in memory and are never logged.
- **Each answer credited as its licence asks**: a weather answer is credited as a
  summary of the Deutscher Wetterdienst's warnings, an OpenStreetMap answer carries
  the ODbL offer, and a share-alike note is never dropped.
- **The service keeps a record of its own faults across deploys**: only warnings
  and errors, only allow-listed fields, masked three times so that no address,
  session, token, coordinate, place or price can be stored, and deleted after
  thirty days. The website's access log is never read.

### Fixed (server 2.1.18)

- **Every motorway names its real ends.** A short connector beside the road (the
  A5's branch to Neuenburg, the A81's to Böblingen) is no longer read as the
  motorway's end. Four motorways changed their ends, and no other: the A5 now runs
  to the Hattenbacher Dreieck, the A81 to Würzburg-West, the A92 to Deggendorf and
  the A99 from München Süd-West to München-Süd. No motorway's length or junction
  count moved.
- **Every page is told to search engines.** After a deploy the site tells IndexNow
  about the pages of every sitemap it publishes, the motorway and place pages
  included, not the main sitemap's 63 pages alone.

### Changed

- **Documentation.** The README has a "New in 2.1.18" box for the live answers.

## [2.1.17] - 2026-10-14

**The motorway pages are written to be found, by a search engine and by an AI assistant, and the home page shows its motorway catalogue reliably.**
The package matches the server's 2.1.17. No tool, prompt or resource was added,
removed or renamed, and no tool description or input schema changed; this release is
about the website and the documentation.

### Changed (server 2.1.17)

- **Titles and descriptions per motorway**, in every language. A translated
  description names no German place, and a motorway whose course the Location Code
  List does not record promises no map.
- **A factual opening sentence** under each page's heading, quotable as it stands:
  every clause appears only when its fact is held, and a stale or failed live
  reading says nothing about the counts.
- **A clearer outline.** The live lists sit under their own heading after the map,
  the planned full closures are a section of their own, and every page has one main
  heading with no level skipped.
- **`llms.txt` and `llms-full.txt`** describe a motorway page as it is now, and the
  full file lists every motorway page in English and German.
- **robots.txt names the AI training and corpus crawlers it used to miss** and keeps
  them off the fuel and place pages, as it already did for the best-known ones; the
  motorway pages stay open to every crawler.
- **The home's motorway catalogue**: each of the ten most affected motorways is a
  card with its route ends and its counts in words, closures and jams in the map's
  colours; a button leads to all 122 motorways. It is answered from its last good
  reading while a new one is prepared, so the first visitors after a refresh no
  longer get an empty block.
- **Accessibility**: the map's credit links are spaced so each is easy to tap; the
  motorway pages measured score 100 for accessibility in Lighthouse.
- **Documentation.** The README has a "New since 2.1.13" box (the motorway pages, with what 2.1.17 added for search), a section on the motorway
  pages, new example questions and new real answers captured from production at
  2.1.17. SOURCES.md names, for every source, the cards and motorway pages it feeds,
  and adds the website's own sources: the BKG VG2500 map base with its source note
  verbatim, and DB-IP. The package description and keywords name motorway traffic.

## [2.1.16] - 2026-10-14

**Every motorway page now has a map, a junction strip with filters, and the services along the road.**
The package matches the server's 2.1.16 and covers the server releases 2.1.15 and
2.1.16. No tool, prompt or resource was added, removed or renamed, and no tool
description or input schema changed. One answer changed: `get_driving_rules` now
dates the lorry ban.

### Changed (server 2.1.15 – 2.1.16)

- **`get_driving_rules` dates the lorry ban (2.1.16).** Asked about the Sunday and
  holiday lorry ban (`topic: "truck_ban"`), it now opens with the next ban day — asked on 2026-10-14, "Nächster Fahrverbotstag: Sonntag, 18. Oktober, 0–22 Uhr, bundesweit." — from
  a calendar of § 30 Abs. 3 and 4 StVO with the holidays per Land and the summer
  Saturdays of the Ferienreiseverordnung; a holiday kept only in some Länder names
  them. Its description, schema and prompts are unchanged.
- **The map (2.1.15).** Germany's outline and the Länder from the BKG's VG2500
  (dl-de/by-2-0), with its source note verbatim under the map; the motorway as a
  schematic line through the points of BASt's Location Code List, broken where the
  list has no course and every break named (2.1.16); closures solid, roadworks
  hatched, jams with their delay. It never draws OpenStreetMap, the share-alike
  parking databases or a fuel price.
- **The junction strip and filter (2.1.15)**, a form that works without JavaScript;
  **interchanges (2.1.16)** name and link the motorways they meet; a chosen stretch
  gives its length.
- **Services along the road (2.1.15):** parking with live free spaces where the
  operator publishes them, the share-alike lorry parks, P+R sites and OpenStreetMap
  car parks in blocks of their own, chargers with their status, traffic cameras as
  links, the road-surface forecast and the DWD's warnings. Since 2.1.16 the chargers
  are also sorted by power class and the page names the longest stretch with no site
  of 150 kW or more.
- **Fuel on a click (2.1.15).** The page carries no fuel price; a button loads at
  most ten stations along the road, each price with its time and the MTS-K note, and
  no crawler follows it. Since 2.1.16 the stations with a recent price come first,
  spread along the whole road.
- **Planned full closures, next 7 days (2.1.16)**: the rows `check_road_status`
  returns for the road with `horizon_days: 7`, soonest first, each with the signed
  detour Baden-Württemberg publishes where there is one.
- **On every motorway (2.1.16):** the lorry ban dated, the advisory speed, the
  rescue lane and the emergency numbers, in the same words `get_driving_rules` uses.
- **Ask your assistant (2.1.16):** a connect button, the address to copy, and two or
  three questions this page can answer, each answered from its own rows with its
  time and source.
- **The motorway index (2.1.16)** gains a search, a "worst right now" order and an
  overview map of Germany; **the home page** lists the worst motorways right now.
- **Fixed (2.1.16):** a charger confirmed minutes earlier no longer reads "possibly
  out of date" on a motorway page, because the page now judges a status by the same
  freshness rule as the tool and the charging card; jam labels on the map no longer
  overlap; and the motorway lines no longer look dashed.
- **Privacy (2.1.15).** The motorway pages are measured by analytics only after
  consent, and only by the motorway's own page address — never a chosen stretch,
  direction or filter, and never your place. The privacy page says so.

## [2.1.14] - 2026-10-14

**Every place now has an Autobahn card, and every German motorway has a page of its own.**
The package matches the server's 2.1.14 and covers the server releases 2.1.13 and
2.1.14. No tool, prompt or resource was added, removed or renamed, and no tool
description or input schema changed. The new pages ask the tools' own questions, so
a page and your assistant agree about the same road.

### Changed (server 2.1.13 – 2.1.14)

- **The Autobahn card (2.1.13)**, right after the road card. Autobahn GmbH's rows
  near a place moved there from the road card, so nothing is shown twice; a Land
  feed's message on a motorway stays on the road card. When no motorway is in reach
  the card names the nearest one; a stale reading says so with its time and shows no
  figure.
- **A page per motorway (2.1.13).** The counts with their time and per direction,
  the next planned full closure, the closures, jams, warnings and roadworks from the
  same statement `check_road_status` answers a road from, the junctions in order,
  the Länder and the places along the road, and a block on asking your assistant,
  after the information.
- **No dead motorway addresses (2.1.13).** Every motorway of the register answers, a
  quiet one with "no current reports" and its static facts; spellings such as `A 3`,
  `a03` or `BAB3` lead to the canonical page, and a number the register does not
  hold leads to the index.
- **Written for search (2.1.13).** Titles and descriptions in seven languages lead
  with how people search, structured data names each page and its place in the site,
  `llms.txt` and `llms-full.txt` list the live page patterns, and the sitemaps list
  every page in every language.
- **Fresh motorway data (2.1.14).** In 2.1.13 the per-motorway summary behind the
  card and the pages could hold up the Autobahn refresh, so motorway readings came
  about every twelve minutes instead of about five. The summary now takes seconds
  and runs beside the refresh, which is back on its own cadence.

## [2.1.12] - 2026-10-14

**The road and parking cards on viafrei.de now answer the way `check_road_status` and `find_parking` do.**
The package matches the server's 2.1.12 and covers the server releases 2.1.11 and
2.1.12. No tool, prompt or resource was added, removed or renamed, and no tool
description or input schema changed. One resource's wording was corrected: the
share-alike parking offer in `viafrei://attribution`.

### Changed (server 2.1.11 – 2.1.12)

- **Land and city feeds on the road card (2.1.11).** A place's road card now reads
  the same feeds `check_road_status` reads for that place. A message that two feeds
  carry is one row, the publisher's own, with the relaying feed credited beside it;
  a message is shown only when its Land can be told. A planned-works programme the
  tool answers separately is not shown as the road today.
- **Every row says where it is (2.1.11)**: the stretch from the message's title,
  else the publisher's own place words, else the two junctions it runs between, else
  the nearest junction. A city's own street messages are no longer crowded out by
  the motorways.
- **Hamburg's traffic cameras on the road card (2.1.11)**: up to two within 5 km, as
  links to the publisher's images and never as an image, with the publisher's caveat
  that the images are not available around the clock.
- **Trucklounge on the parking card (2.1.12).** Up to three nearby lorry parks in a
  block headed as a separate database, with the publisher's own occupancy reading
  and its time, said as a past report once it is old, and never "free now" for a
  value that has not moved in hours. The block carries the ODbL offer of a copy.
- **P+R NRW on the parking card (2.1.12)**, in a block of its own with the
  share-alike sentence. Its occupancy counts are from 2024, so the card, like the
  tool, does not show them.
- **The low-emission-zone sentence (2.1.12).** A Gemeinde the zone table names gets
  the sentence `get_driving_rules` states — the zone and the plaque it needs, or
  that there is none — with the review date and "informational, not legal advice". A
  Gemeinde the table does not name gets nothing, because a missing entry is not a
  missing zone.
- **Watch suggestions (2.1.12).** The weather, road, charging and transit cards
  suggest what to ask your assistant to watch, in this chat; `watch_situation` sends
  nothing anywhere else.
- **`viafrei://attribution` no longer calls the parking export "complete"
  (2.1.12).** The copy we send under ODbL holds every row and the full occupancy
  history except the rows the publisher marks confidential, which no answer uses
  either, and the resource now says so.

## [2.1.10] - 2026-10-14

**The transit card on viafrei.de now uses every public-transport source by its tool's own rules.**
The package matches the server's 2.1.10. No tool, prompt or resource was added,
removed or renamed, and no tool description or input schema changed. The website's
transit card now reads punctuality, station realtime and shared bikes exactly as
`check_transit_disruption`, `get_train_departures` and `find_sharing` do.

### Changed (server 2.1.10)

- **VBB leads in Berlin and Brandenburg.** A place there takes its punctuality
  figure from VBB's live feed (CC BY 4.0) whenever VBB covers the district, is fresh
  and has reported enough trips; otherwise, and everywhere else, DELFI answers as
  before. A VBB figure carries VBB's line and no share-alike sentence.
- **Railway stops matched through the national stop directory.** A station's
  realtime calls are paired with its stops within 300 m by `get_train_departures`'
  rule, and the card then credits the stop directory (DELFI zHV) and DB's station
  data.
- **Shared bikes within 1 km**, by `find_sharing`'s rule: a station counts as
  available only while it is renting, has a bike and its count is at most 15 minutes
  old. Nothing is shown where no publisher has data.
- **DB Timetables stays off the cards.** It is asked once per question under the
  provider's rate limit and nothing of it is stored, so showing it on a page would
  mean asking the provider for every visitor and crawler. It answers in
  `get_train_departures` only.
- **Fixed on the charging card:** each language's own plural forms ("1 charge
  point", not "1 charge points"), and a town an operator typed in English
  ("Cologne") is printed under its own name on the German page, by one national
  rule; `find_charging_station` still prints the town as published.

## [2.1.9] - 2026-10-13

**The charging card on viafrei.de now says what `find_charging_station` says.** The
package matches the server's 2.1.9. No tool, prompt or resource was added, removed
or renamed, and no tool description or input schema changed. What changed is the
website: its charging card now answers from the same rules and the same reading of
the data as the tool, so a card and your assistant asked about the same place agree.

### Changed (server 2.1.9)

- **The charging card follows `find_charging_station`.** It uses the tool's own
  states, per-feed freshness windows and tally, lists only sites that still have a
  live point, and counts the points the tool counts. A site whose every point is
  closed or withdrawn is no longer a row of its own.
- **One physical point, one row.** Where the same charger reached us through an
  operator's own feed and through a republication of it, the card folds the two into
  the row of the better-ranked feed (the operator's own feed before a roaming hub
  before an aggregator) and credits the other feed on that row. Two different sites
  at one address stay two rows.
- **Every status feed whose reading decided a state on the card is credited**, as
  the tool credits it, and a row from the Ladesäulenregister says so beside "no
  status data".

## [2.1.8] - 2026-10-13

**Company offices, what stands at an address, and fewer false jams.** The bridge
itself is unchanged; this release follows the server from 2.1.5 to 2.1.8.

### Changed (server 2.1.6 – 2.1.8)

- **`find_poi` finds company offices.** A name spelled a little differently
  still finds the company; a question that is not about driving gets no filling
  stations or car parks; `limit` now defaults to 10 and goes up to 25 a page
  (it was 5, at most 10), the answer carries a `total` and a cursor for the next
  page, up to 50 in all, and says "more than 50" when a search stopped at its reach instead of a
  count that is not complete. It leads to `find_address` for the address itself.
- **`find_address` lists what is mapped at an address** — the companies, shops
  and buildings OpenStreetMap places there — and says when the address's points
  are several buildings rather than one door mapped twice.
- **A lane narrowing is no longer a jam.** A police traffic message counts as a
  jam only while it still describes queuing traffic, by the same four rules
  everywhere; a months-long lane closure for a building site is answered as
  roadworks, and the home page and the place cards count the same jams.
- **On viafrei.de:** live free spaces on the parking card wherever the operator
  publishes them, OpenStreetMap's named car parks beside them, one road site
  shown once with where it is, a road-weather station at a motorway junction
  named in the page's language, and the status page is no longer public.

## [2.1.5] - 2026-10-13

**Hydrogen stations, more city roads, Kassel's car parks and 23 more charge-point operators.**
The package now matches the server's 2.1.5 and covers the server releases 2.1.0 to
2.1.5 for a user of the connector. One tool was added, `find_hydrogen_station`; no
tool, prompt or resource was removed or renamed, and no other description, schema
or result shape moved. The bridge's own code is unchanged apart from its version and
the re-captured reference.

### Added
- **`find_hydrogen_station`.** Hydrogen (H2) filling stations near a place or a
  coordinate, nearest first: the station's name, address and distance, its pumps
  (700 bar for cars, 350 bar for lorries and buses), its opening hours where
  published and the age of the record. `vehicle` keeps the stations with the right
  pump (`car` or `truck`); the radius is up to 150 km, 50 by default, because the
  stations are few, and an answer with none inside still names the nearest one
  beyond. The data is H2 Mobility's publication on the national access point, under
  CC BY 4.0. It carries **no availability, no price and no working state**, and every
  answer says so.

### Changed
- **More of the city in `check_road_status`.** The works and building sites of
  Bremen, the traffic messages of Kassel, Leipzig and Rüsselsheim am Main, and the
  state of Schleswig-Holstein's large bridges (a wind warning in force, a closure)
  are answered by place. Niedersachsen's works and closures outside the motorways
  are answered by road in `check_road_status` and `find_roadworks_ahead`, which now
  also names each Land once when two feeds of one Land answered.
- **Kassel's car parks in `find_parking`**, ten of them, each with its live free
  spaces and the time of the reading.
- **23 more charge-point operators in `find_charging_station` and `find_nearby`**,
  read from their own publications on the national access point, among them EWE,
  GP JOULE, LichtBlick, Monta, Qwello, SMATRICS, Wirelane, vaylens and the roaming
  hubs ladenetz.de and ladebusiness. An availability feed that has stopped updating
  is never shown as current.
- **Departures at a busy stop, and no other city's trams.** In
  `get_train_departures` and on the site's transit card, a stop with more than ten
  departures in ten minutes no longer reads as having nothing in the next hour. In
  `get_departures` and on the card, a live figure is only matched to a departure
  that goes to the same destination, so a stop in Köln no longer lists a Hannover
  tram.
- **On viafrei.de**: the place cards in a new order, public transport first, then
  fuel, parking, roads, charging, weather and what is nearby; each station's own
  line with its lifts and escalators, the platforms marked step-free and the car
  parks within 300 m; punctuality per district (Kreis); the nearest road-weather
  station's next six hours on the weather card; city messages on the road card; and
  the two nearest hydrogen stations on the fuel card.
- **The README describes 2.1.** A "New in 2.1" box, new example questions, the
  coverage paragraph, and three new real answers captured from the production server
  at 2.1.5: hydrogen stations for a lorry near Hamburg, Bremen's building sites beside
  the motorway jams, and Kassel's car parks with their free spaces. Read it in the
  [README](https://github.com/mavrovde/viafrei-mcp#readme).
- **SOURCES.md follows the register at 2.1.5**: 156 sources, of which 143 are held,
  12 planned and one discontinued. New rows: H2 Mobility's hydrogen stations
  (CC BY 4.0), the LBV.SH bridge states (DL-DE Zero 2.0), Stadt Kassel's car parks
  and occupancy and its traffic messages, Leipzig's traffic messages (both
  dl-de/by-2-0 by each city's terms of use, explained on the page), Bremen's works
  (dl-de/by-2-0), Rüsselsheim am Main's messages (GeoNutzV), the NLStBV's works off
  the motorways (DL-DE Zero 2.0) and the 23 charge-point operators' 43 feeds. Read it
  in [SOURCES.md](https://github.com/mavrovde/viafrei-mcp/blob/main/SOURCES.md).

## [2.1.1] - 2026-10-13

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 2.1.1 while the registry's latest is 2.0.10, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

## [2.0.10] - 2026-10-13

**The same connector, with a README and a source list that say what 2.0 can do.**
The package now matches the server's 2.0.10. **Nothing a connector sees has
changed since 2.0.9**: no tool, prompt or resource was added, removed or renamed,
and no description, schema or result shape moved. The re-captured reference
differs from 2.0.9 only in the version string and the capture date. Server 2.0.10
changed the website, not the tools: on viafrei.de your place is now named in full
("Köln Hbf, Köln"), the browser remembers a place only after you choose one, and
every card row with its own point links to OpenStreetMap's map.

### Changed
- **The README describes 2.0.** The "Real answers" are new, captured from the
  production server at 2.0.10: live tram and bus delays from `get_departures`, a
  station's lifts and escalators, roadworks between two junctions, a fuel answer
  that lists OpenStreetMap stations where no price is held, the München P+R
  occupancy forecast, Type 2 charging in Leipzig, a coordinate described in words,
  and a frost warning beside the DWD road-surface forecast. The "New in 2.0" box, the example questions and the
  coverage paragraph were rewritten to match. Read it in the
  [README](https://github.com/mavrovde/viafrei-mcp#readme).
- **SOURCES.md is rebuilt from the server's register.** Every one of the 104
  sources the server's `viafrei://attribution` lists at 2.0.10 has a row: its
  attribution line, its licence, what it feeds (which tools, and which cards on
  viafrei.de), and whether it is held (91), planned (12) or discontinued (one).
  New since the last version of the page: the Autobahn GmbH traffic messages with
  BASt's location list, Hamburg's roadworks and traffic cameras, the
  Baden-Württemberg roadworks register and signed detours, the DWD road-surface
  forecast, Leipzig's P+R, München's car parks, P+R sites and P+R forecast,
  Dortmund and Wuppertal, fifteen Baden-Württemberg parking publishers, and the
  OpenStreetMap national boundary as an alteration of OpenStreetMap. A new section
  says what we hold back and why (among them DB BahnPark, discontinued, and the
  motorway lorry-park occupancy, not ingested), and one names the website's own
  extra source. Read it in
  [SOURCES.md](https://github.com/mavrovde/viafrei-mcp/blob/main/SOURCES.md).

## [2.0.9] - 2026-10-13

**Live delays for buses, trams and the U-Bahn, and OpenStreetMap fuel stations beside the priced ones.**
The package now matches the server's 2.0.9 and covers the server releases 2.0.0 to
2.0.9. None of them was published as a package before, so their changes for a user
of the connector are described here. No tool, prompt or resource was added, removed
or renamed. One input became stricter: `watch_situation`'s `condition` now refuses a
key it does not know (see Changed). The descriptions of `get_departures`,
`watch_situation`, `check_road_status`, `find_parking`, `find_poi` and
`describe_location`, and of the `explain_this_coordinate` prompt, were reworded. The
bridge's own code is unchanged apart from its version and the re-captured reference.

### Added
- **Live departures in `get_departures`.** Each departure now carries one live
  figure where a live feed holds one: a delay, "on time" or a cancellation. It comes
  from DELFI's SIRI ET first, then DELFI's GTFS-RT Trip Updates, and otherwise the
  row shows the timetable time, labelled as the plan. Buses, trams and the U-Bahn get
  live delays for the first time. In the structured result each row carries a `live`
  object (`source`, `delayMin`, `cancelled`, `noForecast`), and a board with at least
  one live figure reports `dataKind: "timetable_with_realtime"`. Every feed that
  carried a shown row is credited, and both are share-alike (see
  [SOURCES.md](SOURCES.md)). `get_train_departures`' DELFI block adds the Trip
  Updates beside the SIRI ET calls.
- **OpenStreetMap fuel stations we hold no price for.** `find_fuel_station`,
  `find_cheapest_fuel` and `find_nearby` list the nearest fuel stations OpenStreetMap
  maps where we hold no priced station within 300 m. They come as a list of their own
  (`osmFuelStations` in the structured result) and never with a price. They are
  credited to OpenStreetMap under the ODbL 1.0, with the copy offer, and only stations
  inside Germany's national boundary are listed.
- **`find_cheapest_fuel` answers a town we held nothing for in the same call.** When
  a question starts a station lookup, the tool waits up to eight seconds for it and
  lists the stations with the prices the lookup returned. After that wait, the answer
  says prices follow within about a minute. The structured result gains
  `askedProvider`, `discovery` and `areaState: "discovering"`.
- **Live P+R occupancy in Leipzig.** `find_parking` lists Stadt Leipzig's P+R sites
  with their live free spaces.
- **nextbike's German systems from nextbike's own index.** `find_sharing` no longer
  depends on a hand-kept list of nextbike systems.

### Changed
- **`watch_situation`'s `condition` is strict.** An unknown key, or a key of another
  kind, used to be dropped silently, and the watch opened with the defaults. It is now
  refused by name, in the caller's language, with the keys that kind takes. The schema
  says so (`additionalProperties: false`), the description lists each kind's keys with
  an example, and the confirmation repeats the condition it applies with the defaults
  filled in. A client that sent extra keys must drop them. The description also asks
  for `hours` (default 3, at most 24) to be set to cover the time asked about.
- **A session keeps its language.** When a call leaves out `language`, the answer uses
  the language this session last asked for, or last showed English evidence for,
  before falling back to German.
- **`find_parking` reads every car source and lists them nearest first.** OpenStreetMap
  car parks are read for every car question at a place, not only where no city car
  park is held.
- **Departure boards name what actually runs.** A rail replacement bus is "SEV-Bus
  RE7", and a letter-only line gets its mode word ("Bus K").
- **`describe_location` names the Gemeinde, Kreis and Land the point lies in**, read
  from the municipality's official key rather than from the nearest gazetteer point,
  with a note near the national border. The `explain_this_coordinate` prompt says the
  same.
- **`find_poi` finds a kind, not only names that contain the word**: doctors,
  dentists, vets, toilets, ATMs and banks, post offices, supermarkets, bakeries,
  hotels, hostels, restaurants and more ("a hotel in Weimar").
- **`check_road_status`'s description** names the Hamburg traffic camera locations it
  shows, and no longer says "one road or place per call".

### Fixed
- **Places resolve to what was asked.** A landmark, station or airport resolves to
  that object ("Nuremberg Airport", "Worms station"), not to the town centre. One place
  is no longer offered as several. A named stop is the stop asked, or the answer says
  it is not. `find_place` finds motorways ("A7", "BAB 9") and junctions by name.
  `find_address` gives the street and its nearest mapped house numbers when the number
  is not mapped. Every Hamburg district is Hamburg.
- **Road answers count what they list.** A message whose own words close the road is
  counted as a closure. An item filed under one motorway but naming another is listed
  under the road it names. Roadworks count only inside the time windows the publisher
  states.
- **Transit alerts stay in their network's Länder**, instead of appearing under a
  neighbouring Land.
- **Answers carry their data's own time.** A weather warning fetched minutes ago no
  longer reads as a day old. Double-encoded provider text is repaired exactly and never
  guessed.

### On viafrei.de
The site runs on the same server and data. These changes are not part of the
connector:

- **The home finds your area.** It shows the cards of one place: one you choose, the
  browser's position rounded on your device, or an approximate place from your IP
  address, which is never stored. Every location choice is remembered for the next
  visit, and towns have pages of their own.
- **The cards show what the tools know.** Departures carry the same live figures. Each
  station lists its lifts and escalators, with every one that is out of service and
  since when. A roadworks site shows its position between the junctions, with length,
  speed limit and width left. Unpriced OpenStreetMap fuel stations appear beside the
  priced ones.
- **A News page** in seven languages, with an Atom feed.
- **A public status page** at status.viafrei.de, in seven languages, per source and
  per domain, with a JSON summary and an Atom feed.

## [1.9.17] - 2026-10-11

**English answers, watches by name, and new roadworks, road-weather and parking data.**
The package now matches the server's 1.9.17 and covers the server releases 1.9.14 to
1.9.17. 1.9.14 to 1.9.16 were never published as
packages; their changes are described here. No tool, prompt or resource was added or
removed. `find_roadworks_ahead` gained a `place` argument, and `road` is no longer
required there. Every tool's `language` description and the server instructions were
reworded, and the descriptions of `check_road_status`, `find_roadworks_ahead`,
`check_weather_warnings`, `watch_situation`, `stop_watch` and `find_parking` changed.
The bridge itself gained one release workflow; its code is unchanged apart from its
version and the re-captured reference.

### Added
- **Hamburg city roadworks by place.** `find_roadworks_ahead` takes a new `place`
  argument: a district, street or address in Hamburg ("Hamburg-Altona",
  "Wilhelmsburg", "Köhlbrandbrücke") lists the city's own released roadworks
  (Bauweiser) within 3 km of it, current or planned. Give `road` or `place`; `road` is
  no longer required. Outside Hamburg, city roadworks are not held and the answer says
  so. `check_road_status` by place lists them too, with up to two nearby Hamburg
  traffic camera locations (locations only, never an image).
- **Roadworks in Baden-Württemberg.** `find_roadworks_ahead` and `check_road_status`
  now include current and planned roadworks on Baden-Württemberg's Bundes- and
  Landesstraßen, from MobiData BW. The `check_road_status` description lists BW beside
  NI, SN and TH as a Land whose Land roads it answers when the Land or a town is
  passed as `place`.
- **Signed motorway detours in Baden-Württemberg.** When a BW Autobahn closure matches a
  published Bedarfsumleitung, `check_road_status` names the U-route, quoted as a note
  on the signage and not as a route recommendation.
- **The DWD road-surface forecast.** At a town or coordinate, `check_weather_warnings`
  adds the DWD Straßenwetter-Prognose for the nearest road-weather stations: the
  forecast road condition, from dry to black ice, and the road temperature. It is
  labelled as a model forecast, not a measurement and not an official warning. The
  tool's title is now "Weather warnings and road-surface forecast", it names icy roads
  (Glätte, Glatteis) among the questions it is for, and its description was shortened.
- **Car parks across Baden-Württemberg and in München.** `find_parking` answers from
  MobiData BW's ParkAPI, for licensed sources only, each facility credited to its own
  source; a reading older than 30 minutes is not shown as occupancy. München's car
  parks and P+R sites are listed too. A P+R site with no live reading shows the city's
  forecast class for the current hour, dated, and never as free spaces.
- **The MCP Registry entry follows every release.** A new `MCP Registry` workflow
  runs after each successful npm release, the same way the Smithery workflow does:
  after a tag pushed by a person, and dispatched by `Version sync` after an
  automatic release, which now waits for it beside Smithery and the release page.
  It checks that the live server reports the release's version, writes that
  version into `registry/server.json` (the remote entry `de.viafrei/mcp`, with the
  Streamable HTTP and SSE endpoints), validates it with a pinned, checksum-verified
  `mcp-publisher`, publishes it with the domain key held in the `mcp-registry`
  environment, and reads the registry back until the version is listed as latest.
  A version the registry already holds is reported and not published again, so a
  re-run is safe.

### Changed
- **`watch_situation` takes a name as the key.** "Tell me when a warning comes for
  Kiel", "watch Köln Hbf" or "a charger in Würzburg" now open the watch directly, with
  no read tool first. A place resolves to the DWD warn cell it lies in, a stop or
  station name to its DHID (the way `get_departures` resolves a stop), and a place for
  a charger watch to the nearest charging site that reports live occupancy. The answer
  names the key it resolved to. A name that fits several places or stops gets a
  which-one list and opens no watch. Ids work as before. The `kind` and `key`
  descriptions say this.
- **`stop_watch` finds a watch by the person's words.** With `kind` and a place or stop
  name ("Kiel", "Köln Hbf"), a weather, charger or station watch is found the way
  `watch_situation` resolved it; the id the watch carries works too.
- **`find_parking` and a direction of travel.** The `road` description now says that a
  road list is in name order and cannot follow a direction such as "A4 Richtung
  Görlitz"; ask with `place` for the destination or the next town instead, which
  answers nearest first.

### Fixed
- **English questions get English answers.** Every tool's `language` description and
  the server instructions now say plainly that the default is German, and that the
  field must be set to the language the user writes in, or an English question is
  answered in German. When a client leaves it out anyway, the server now infers
  English from clear English evidence in the person's own words, such as "Cologne",
  "Munich" or "main station". An explicit value is never overridden, and German input
  stays German.
- **`find_charging_station` no longer times out around Ulm** when only free chargers
  are asked for.
- **Answer details.** `check_transit_disruption` answers a town whose official name
  carries a qualifier ("Fürstenwalde" for "Fürstenwalde/Spree"). `check_weather_warnings`
  dates every validity time when the result is from another day. A place that is one
  town plus its own stations ("St. Peter-Ording") is answered as the town.
  `check_road_status` says when it holds no current motorway reading, so "no closures"
  never rests on planned works alone.

## [1.9.13] - 2026-10-11

**Fuel prices fetched when you ask, Hamburg police messages, and live car parks in
Wuppertal and Dortmund.** The package now matches the server's 1.9.13 and covers the
server releases 1.9.10 to 1.9.13. 1.9.10 to 1.9.12 were never published as packages;
their changes are described here. No tool, prompt or resource was added or removed,
and no argument was added. Two tool descriptions changed (`find_parking` and
`check_road_status`). The bridge itself is unchanged apart from its version and the
re-captured reference.

### Added
- **Fuel prices are fetched when someone asks.** When `find_cheapest_fuel` or
  `find_fuel_station` names one clear place (a resolved town or a coordinate), the
  server first asks Tankerkönig for the current prices of up to ten of the nearest
  stations whose price is older than five minutes. The answer waits up to 4 s, and
  otherwise says that a request is still running. This is the pattern Tankerkönig
  asks apps to use, requests on demand on a user's action. It is rate-limited per
  area, per station and per hour, and makes one attempt, never a retry.
- **Fuel for towns just outside coverage.** When no station is held within 5 km of a
  place, `find_cheapest_fuel` asks which stations exist there. Towns such as Unna or
  Hilden used to get only a station several kilometres away.
- **Police traffic messages of every Land in place answers.** `check_road_status`
  with a `place` lists the traffic messages of the Länder police reporting offices,
  Polizei Hamburg included. A message carried by several feeds is shown once and
  credits every one of them.
- **Wuppertal and Dortmund car parks with live occupancy** in `find_parking`. Each
  count is dated by the publisher's own timestamp, and the cities' note about
  faults is shown.

### Changed
- **`check_road_status` answers a Land road for the Land asked.** When no Land-road
  source is held for that Land, the answer says so first, and says that no report
  does not mean the road is open. Matches in other Länder follow, labelled as a
  different road with the same number. The description now says to pass the Land
  or a town as `place`.
- **Rest areas in `find_parking`.** No source we hold classifies rest areas, so
  `kind` no longer offers `rest_area` as a filter. The value is still accepted: it is
  answered as `any`, with a sentence saying why. The description now says
  "motorway lorry parks" instead of "rest areas with lorry spaces".
- **Fuel prices outside the cities are fresher.** The background refresh is split
  more evenly, so every station's stated maximum age is now under a day.
- **Warning-vest rules are advice.** `get_driving_rules` gives the place and number
  of warning vests as advice, not law, in German and English.

### Fixed
- **Faster answers.** Disruption questions about a Kreis read the Kreis instead of the
  whole Land (Aachen over 120 minutes: 9.4 s to 0.44 s in a load test). Charger
  availability and the stop-name lookup are faster too.
- **`describe_location`** shows an administrative area only when it contains the
  point, never a neighbouring Land.
- **`check_transit_disruption`** reports cancelled stops as their own figure, not as
  part of the late trips.
- **Departure boards.** One departure listed under several stop points or line names,
  or one train under two labels, is one row.
- **Answer details.** Closure lines no longer carry internal work-order codes.
  "Frankfurt" names which Frankfurt was taken. `find_fuel_station` dates its answer
  by the newest price shown. An OpenStreetMap row across the border carries no German
  Land. A town is listed before the station named after it. A charger watch that can
  never fire says so.

## [1.9.9] - 2026-10-09

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 1.9.9 while the registry's latest is 1.9.8, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

## [1.9.8] - 2026-10-09

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 1.9.8 while the registry's latest is 1.9.7, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

## [1.9.7] - 2026-10-09

**Search engines are told when viafrei.de changes.** The package now matches the
server's 1.9.7. No tool, prompt or resource was added or removed, and no tool
description or argument changed; the bridge itself is unchanged apart from its
version and the re-captured reference.

### Added
- **IndexNow for viafrei.de.** The site publishes its IndexNow key file, and each
  deploy submits the pages of its sitemap that changed (and those that were
  removed) to IndexNow, so Bing and the other participating search engines see new
  and updated pages without waiting for a crawl. It changes nothing about the MCP
  endpoint or the tools.

## [1.9.6] - 2026-10-09

**Directories can read the tool list whatever they send as `Accept`.** The package
now matches the server's 1.9.6. No tool, prompt or resource was added or removed,
and no tool description or argument changed; the bridge itself is unchanged apart
from its version and the re-captured reference.

### Fixed
- **A session-less `tools/list` answers any client that accepts JSON.** In 1.9.5
  most directory crawlers were refused with `406 Not Acceptable`, because they do
  not send `Accept: application/json, text/event-stream`. That request only ever
  answers one JSON document, so it now accepts no `Accept` header at all, `*/*`,
  `application/*` or `application/json` (with any parameters and a weight above
  0); the most specific range decides, as RFC 9110 describes. A header that names
  only other types, or refuses JSON with `q=0`, still gets 406.
- **Sessions are unchanged.** `initialize` and every request inside a session still
  need both `application/json` and `text/event-stream` in `Accept`, as the MCP
  Streamable HTTP transport specifies. The stdio bridge sends both, so `npx viafrei`
  behaves exactly as before.

## [1.9.5] - 2026-10-09

**Train types, points of interest found by name, and a server card for directories.**
The package now matches the server's 1.9.5 and covers the server releases 1.9.0
to 1.9.5. 1.9.4 was never published as a package; its changes are described here.
No tool, prompt or resource was added or removed. One tool gained an argument, and
four tool descriptions changed.

### Added
- **`get_train_departures` filters by train type.** The new optional `categories`
  argument takes `ICE`, `IC` (also EC, ECE, Railjet, Nightjet), `RE` (also IRE),
  `RB` or `S`, so "the next ICE from Frankfurt" lists only ICEs.
- **Directories can read the tool list without a session.** A single `tools/list`
  POST to `https://mcp.viafrei.de/mcp` without a session id now gets the same
  catalogue a session gets. Every other request still needs `initialize` first.
- **A server card.** The MCP Server Card is served at
  `https://mcp.viafrei.de/.well-known/mcp.json`, and its version is the server's
  own. `viafrei.de/.well-known/mcp/server-card.json` serves the same document.
- **Islands are places.** "Rügen", "Sylt" or "Usedom" resolve to the island. A
  town on its island still answers as the town.

### Changed
- **`find_poi` finds the thing named.** "Hotel Adlon", a company's plant, an office
  or a trade fair now come back as themselves. A feature that only borrows a name
  (a taxi rank or a car park named after it) no longer ranks as the thing.
  A kind word alone, in German or English ("Apotheke", "pharmacy"), lists the
  nearest of that kind. The `name` and `category` descriptions say that a company
  plus a type puts the type in `category`, and that fuel, charging and parking
  have their own tools. A nationwide search for a hotel by name now finds the
  hotel. Kind-word searches in big cities are much faster.
- **`find_charging_station` folds one place into one line.** `limit` now counts
  lines. Records of one place within 50 m that read alike become one line that
  says how many units it holds, and `structuredContent.sites` lists every record
  of the lines shown. A missing kWh price is named as missing.
- **`check_autobahn_traffic` shares the page between roads.** Jams come first,
  then closures, other reports, then roadworks, and within each kind the roads
  named take turns.
- **Departures.** A board line's mode word comes from the route type, and its
  destination is never blank. The bus filter no longer lets S-Bahn or U-Bahn
  trains through, and night trams are no longer dropped. A service alert that
  names lines but no stop is placed where those lines stop.
- **Station facilities.** Where one data set lists only part of a station's
  lifts and escalators, `check_station_facilities` now merges in DB's full list.
  A list that is still partial says that a status not fetched does not mean out
  of service.
- **Roadworks.** `find_roadworks_ahead` takes lanes, hard shoulder and speed
  limit from the construction phase in force at the time asked, and names that
  phase. A site that has already begun is never called planned.
- **Fuel.** `find_fuel_station`, `find_cheapest_fuel` and `find_nearby` agree on
  which areas are covered. An empty answer in a covered area says how many
  stations are known there. A district is searched as a circle, and the answer
  says so.
- **Places and nearby.** A town named without a comma is searched first. A
  trailing "Germany" or "Deutschland" is dropped only when what is left is a
  place. The nearest motorway junction comes from OpenStreetMap's junction nodes.
  A place shows one line, not one per source.
- **Smaller answers.** `get_driving_rules` answers for 31 October
  (Reformationstag). `find_place` tells "more exist" apart from "there may be
  more". `find_sharing` says why a station has no dock count. Train departure
  boards and address lookups are faster.

### Privacy
- **The server counts its own use, and nothing about the people using it.**
  Requests are counted per hour by tool, method and client program (from a
  fixed list of known MCP clients). No IP address, session id, argument,
  question text or place is stored. viafrei.de's Datenschutzerklärung describes
  this count.

## [1.9.3] - 2026-10-08

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 1.9.3 while the registry's latest is 1.8.30, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

## [1.8.30] - 2026-10-08

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 1.8.30 while the registry's latest is 1.8.29, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string and the capture date moved.

### Added
- **Listed in the Official MCP Registry as `de.viafrei/mcp`.** The README names
  the entry and its `server.json`, the `llms.txt` summary for AI tools, and the
  published test rounds.

## [1.8.29] - 2026-10-07

**The bridge catches up with eleven server releases of the 1.8 stabilisation.**
The package now matches the server's 1.8.29. No tool, prompt or resource was
added or removed. These releases make answers more precise and easier to
follow up, and they tune the tool descriptions an assistant chooses by.

### Changed
- **`stop_watch` can stop a watch by what it watches.** When the watch id is
  not at hand, `kind` with `key` ends a road or place watch ("stop watching
  the A5"), and `kind` alone ends the one station, region, weather or charger
  watch.
- **Places carry coordinates and their Land.** Place, address and POI lines
  give coordinates and the Bundesland, and categories are named in words
  ("Krankenhaus", not a tag). A departures answer prints the stop id, so the
  next question can reuse it.
- **Parking.** Where no operator or city publishes car parks, `find_parking`
  and `find_nearby` list car parks from OpenStreetMap. These are kept apart
  under ODbL and have no capacity or occupancy. On a search by place with no
  kind given, lorry parks get their own section after the car parks.
- **Fuel.** A price older than 24 hours is never ranked with current ones.
  When a city has no price, the fuel tools now say why. Opening hours are
  filled in steadily from the price provider.
- **Roads.** `check_road_status {place}` answers for jams inside a city, and
  takes a road for its Land. A roadworks site is one line however many
  segments it has. Both road tools count sites rather than segments and say
  what is in force now. A yes/no question on whether a road is closed goes to
  `check_road_status`.
- **Departures.** `get_departures` adds the stops of the same station that
  the timetable lists separately. Answers cover the place named in the
  question and reach 48 hours ahead at any hour. A rail line from a named
  departure station goes to the station's board.
- **Charging.** "Fast" means at least 50 kW and HPC at least 150 kW
  (`min_power_kw`). A status nobody has confirmed for 30 minutes is shown as
  old.
- **Answers in English** quote and label the provider's own German text
  rather than translating it, and decimals follow the answer's language.
  Lists and boards say when they are cut short, and duplicates are folded.
- **Station facilities** tell "none listed" apart from "no data". The
  structured result of `check_station_facilities` gains a `coverage` field,
  and a station the data does not cover now reports `known: false` with
  `reason: "not_covered"` (it was `known: true`). A client reading `known`
  should expect the new value.
- **Sharing.** The Ruhr's public bike share (metropolradruhr) is read
  directly.

### Dependencies
- **`@modelcontextprotocol/sdk` 1.30.0 to 1.31.0** in the lockfile.

## [1.8.18] - 2026-10-06

**The bridge catches up with eighteen server releases, and the service enters a
stabilisation phase.** The package now matches the server's 1.8.18. Since 1.8.0 the
server has gained a twenty-first tool, many more sources and a large round of
fixes. This release describes them, and it carries the beta notice the server's
instructions already give.

### Added
- **`find_sharing`** — shared bikes near a place, from nextbike's and Donkey
  Republic's public GBFS feeds (CC0 1.0): stations with bikes and free docks
  now, and free-floating bikes around, with distance and data age (within 5 km;
  e-scooters are not covered). It is read-only, and the README lists it under
  its own group.
- **More road sources:** police and city traffic reports from Baden-Württemberg,
  Schleswig-Holstein and Berlin (and from Köln and Hannover whenever those
  cities publish one), roadworks on state roads in Niedersachsen, and on
  federal and state roads in Sachsen and Thüringen.
- **Berlin and Brandenburg punctuality** from VBB's own realtime feed (CC BY
  4.0). DELFI remains the source for the rest of Germany.
- **Charging:** the Bundesnetzagentur charging register, and live status from
  more operators.
- **Parking:** car parks in Hamburg, Münster and North Rhine-Westphalia, and
  occupancy where the operator publishes it.
- **SOURCES.md** now has one row for every source in the server's
  `viafrei://attribution` resource, with its attribution line, its licence and a
  status measured on 2026-10-06 from 1,081 real answers.

### Changed
- **Beta notice.** ViaFrei is being stabilised: sources are still being added,
  and answers and coverage can change. Answers are written by an AI assistant
  from our data and can contain mistakes. Check anything important (a closure,
  a departure, a price) against the source the answer names. The README says
  this at the top.
- Tool descriptions were refined for `check_road_status`, `find_roadworks_ahead`,
  `find_poi`, `check_transit_disruption` and `check_station_facilities`. So were
  the `viafrei://addresses` resource and the `compare_travel_options` and
  `plan_commute` prompts. `API.md` and the README catalogue are regenerated from
  the running server.
- **New parameter values.** `find_poi`'s `category` accepts `historic` and
  `natural`; the `road` argument of `check_road_status` and
  `find_roadworks_ahead` accepts state roads (`L 3`, `S 84`) as well as
  motorways and federal roads.
- **New server instructions.** The `initialize` instructions now name the
  source families and ask clients to show `_meta.conditionNote` verbatim, as
  they already show `purposeNote`: some sources attach a condition to how
  their data may be shown.

### Fixed
- **Punctuality for a whole region answers again.** Large regions such as Bayern,
  Nordrhein-Westfalen, Hamburg, München, Köln, Rhein-Main and the Ruhr area had
  stopped answering after 10 seconds. They now answer in 0.3–4 seconds. One
  Land, Niedersachsen, is still being fixed.
- **A Berlin/Brandenburg answer no longer states a licence limit that VBB does
  not set.**

## [1.8.0] - 2026-10-05

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 1.8.0 while the registry's latest is 1.7.5, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**CHANGED** — the automation knows what moved, not what it means:

- tools: find_roadworks_ahead differs between the server and the snapshot
- instructions: the server's initialize answer differs from the snapshot's

### Changed

- **`find_roadworks_ahead` covers Bundesstraßen in Niedersachsen.** Besides an
  Autobahn ("A7"), the `road` argument now takes a Bundesstraße in Niedersachsen
  ("B6"), from the Land's planned-roadworks feed. Bundesstraßen elsewhere,
  Landesstraßen and city streets are still not covered, and the tool says so.
  The pattern accepts `B` as well as `A`; everything else is unchanged.

- **The server tells the assistant that ViaFrei is in beta.** Its instructions now
  add that sources are still being added and answers and coverage can change, so an
  assistant asks the user to confirm a closure, a departure or a price with the
  source the attribution line names when a decision depends on it.

- **Release pages read as normal release notes.** The page is no longer the CHANGELOG
  block verbatim. The Version sync paragraph meant for the maintainer (registry numbers,
  the probe's verdict, the raw list of catalogue differences)
  becomes one sentence, "This release mirrors server X.Y.Z.", plus "the tools, prompts
  and resources are unchanged" when that is true. Wrapped lines are joined, and every
  page ends with an Install section and a Full changelog link. A pure mirror is titled
  "same tools, mirrors the server". A changed surface that nobody described now fails
  the page rather than publishing a list of tool names.

## [1.7.5] - 2026-10-05

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 1.7.5 while the registry's latest is 1.7.4, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

## [1.7.4] - 2026-10-05

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 1.7.4 while the registry's latest is 1.7.3, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**CHANGED** — the automation knows what moved, not what it means:

- tools: find_roadworks_ahead differs between the server and the snapshot
- tools: check_transit_disruption differs between the server and the snapshot
- resources: viafrei://coverage differs between the server and the snapshot

**`find_roadworks_ahead` accepts a window of up to 92 days.** The limit in its
description and in the `to` argument's description moves from 90 to 92 days, so a
three-month question that spans two 31-day months fits in one call. The schema, the
default of 7 days and the 20-site cap are unchanged.

**`check_transit_disruption` names the conurbations it understands.** The `region`
argument's description now lists Ruhrgebiet, Rhein-Ruhr and Rhein-Main beside a
Bundesland, a city and a Kreis. The argument's type and length cap are unchanged.

**The `viafrei://coverage` resource says which large cities hold no fuel price yet.**
Only its description changed; its URI, name and media type are as before.

No tool, prompt or resource was added or removed, and no output shape in the snapshot
moved. This block describes what the catalogue shows; a change in how the server
answers that leaves the published schemas and descriptions alone cannot be read off a
snapshot and is not claimed here.

## [1.7.3] - 2026-10-05

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 1.7.3 while the registry's latest is 1.7.0, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**CHANGED** — the automation knows what moved, not what it means:

- tools: check_autobahn_traffic differs between the server and the snapshot
- tools: find_cheapest_fuel differs between the server and the snapshot
- tools: find_fuel_station differs between the server and the snapshot
- tools: find_parking differs between the server and the snapshot
- tools: check_road_status differs between the server and the snapshot
- tools: find_charging_station differs between the server and the snapshot
- tools: find_place differs between the server and the snapshot
- tools: find_poi differs between the server and the snapshot
- tools: find_address differs between the server and the snapshot
- tools: find_nearby differs between the server and the snapshot
- tools: check_transit_disruption differs between the server and the snapshot
- tools: check_weather_warnings differs between the server and the snapshot
- tools: get_train_departures differs between the server and the snapshot
- tools: get_departures differs between the server and the snapshot
- tools: check_station_facilities differs between the server and the snapshot
- tools: watch_situation differs between the server and the snapshot
- tools: stop_watch differs between the server and the snapshot

**Every free-text tool argument now has a length cap.** Sixteen of the seventeen differences
add a `maxLength` to string arguments that had none, and for fifteen of those tools it is
the only change: the place-like inputs — `place`, `region`, `station`, `stop`, `near`,
`in`, a POI `name`, a station `name`, a `find_place` query — stop at 120 characters,
`find_address`'s `query` at 160, a fuel `brand` at 60, `find_parking`'s `road` at 16, a
`get_departures` `stop_id` and a `stop_watch` `uri` at 64, and the
`check_autobahn_traffic` pagination `cursor` at 256. The minimum lengths, enums and
descriptions of those arguments are unchanged. A value longer than its cap no longer
matches the tool's input schema, so a client that validates arguments against the schema
can tell before it sends the call.

**`find_parking` returns share-alike sources as separate lists.** Its description now
says "ODbL and CC BY-SA sources are separate lists (up to three)", and the 10-site limit
is now per list. It also shortens the rest: "where published, free spaces now and the
reading's age"; a missing free count reads "no published count, not full"; the fuel and
EV redirects move into parentheses; and "stop, rest" is dropped from the when-to-use
examples. The
licences behind the two extra lists are what SOURCES now names (below).

**`watch_situation` says exactly which key a station watch takes.** A `station` key is a
stop DHID — one of `stop.stopIds` from `get_departures`, e.g. "de:14612:28". An EVA
number from `get_train_departures` ("8000207") is not a stop id and is refused, as is an
id no known stop carries. The other kinds read as before: `region` from
`check_transit_disruption`, `weather` from `check_weather_warnings`, `charger` from
`find_charging_station`.

No tool, prompt or resource was added or removed, and no output shape in the snapshot
moved. This block describes what the catalogue shows; a change in how the server
answers that leaves the published schemas and descriptions alone cannot be read off a
snapshot and is not claimed here.

### Added

- **A pure mirror releases itself.** When the `Version sync` proposal only mirrors
  the server (surface unchanged, every offline gate passed, leak sweep clean), the
  workflow now waits for the pull request's required checks (CI and SonarCloud, at
  most 30 minutes), merges it with a merge commit, tags `vX.Y.Z` on the merge
  commit, dispatches the `npm` workflow on the tag, and after npm succeeds
  dispatches `Smithery` and `Release page`. The dispatches are needed because a tag
  pushed with `GITHUB_TOKEN` starts no workflow. A red or still-pending check
  merges nothing and leaves the pull request for a person; a changed surface is
  still a draft for a person, as before. The decisions live in
  `scripts/auto-release.mjs`, and its offline self-test runs in CI. Each job asks
  only for the permissions it uses, and the workflow grants nothing at the top level.
  Required checks are matched by name and reporting app. A release that stopped
  halfway (tagged but not on npm, or merged by the workflow but not tagged) turns
  the next hourly run red with its remedy, instead of reading as "awaiting tag";
  CONTRIBUTING describes each recovery.
- **The catalogue probe treats the server's instructions, capabilities and protocol
  version as surface.** All three ship in API.md, so a change to any of them is now
  reported WRONG, not DATED. The proposer reads DATED positively: exit 0, or exit 1
  with the DATED report and not the WRONG one. Any other report is a new
  `unclassified` verdict, which opens a draft and never takes the automatic path.
- **Release pages are written from the CHANGELOG.** A new `Release page` workflow
  runs after the tag's npm run succeeds, verifies again that npm serves the version,
  and creates the GitHub release page: the body is the tag's `## [X.Y.Z]` block, the
  title is `viafrei vX.Y.Z — ` plus the block's first bold lead other than the
  Version sync proposer's "Mirrors the server" (which is used only when it is the
  sole lead), and it is marked
  Latest only when the tag is the highest version. A page that already exists is
  left unchanged; a missing or empty block fails the run and names the tag. The one
  permission it holds is `contents: write`, on that job only. The rules live in
  `scripts/release-notes.mjs`, whose offline self-test runs in CI; CONTRIBUTING
  describes the flow.

### Changed

- **SOURCES lists the parking sources `find_parking` now answers from.** Six rows: Köln
  car-park occupancy (DL-DE/Zero-2.0), NRW car parks (dl-de/by-2-0), P+R NRW (**CC
  BY-SA**), Christophorus Parking (dl-de/by-2-0), Bosch (CC BY 4.0) and Trucklounge
  Ecopark (**ODbL 1.0**), with their attribution lines as the server's register gives
  them. Five are `live`, each named by a public answer on 2026-10-05; Bosch is `read`,
  because no answer that day named it. A new section near the top says what the two
  share-alike ones mean for the reader, and the page now names server 1.7.3.
- **Version sync runs every hour instead of every six,** at minute 30, so it never
  reads the server in the same minute as `Freshness`. Each run is still one
  `initialize` and the four list calls, with no tool call.
- **The npm workflow is named `npm`, and it verifies its own publish.** "Publish" no
  longer says where, now that the `Smithery` workflow publishes too; the file stays
  `publish.yml`, which npm's trusted publisher is configured against. After `npm
  publish`, `scripts/verify-published.mjs` reads the registry past both caches until
  the version is served, then asserts `latest`, provenance, `repository.url` and the
  tarball, so a release that did not land fails the run and Smithery does not start.
  Its offline self-test runs in CI.
- **The Smithery workflow verifies the public listing.** After the release reaches
  `SUCCESS`, `scripts/verify-smithery.mjs` reads the public registry entry (no key)
  until it lists exactly the tools, with their descriptions, the prompts and the
  resources of `catalogue.json`. That file is read from a checkout of the default
  branch, never the commit the triggering run names (a `workflow_run` job does not
  execute code from a ref it is handed), and the run refuses unless its
  `serverInfo.version` is the release's. Its offline self-test runs in CI.
- **The Smithery workflow sets the listing's repository link** to the repository it
  runs in (and the homepage to viafrei.de) on every release. A publish re-scans the
  server but does not carry these, and the team listing had none after the move.
- **SonarCloud analyses the shipped code only.** `.sonarcloud.properties` scopes the
  analysis to `src/`, the code compiled into the published package; the CI tooling,
  tests and workflows are judged by their self-tests and review.
- **`verify-published` HEADs a tarball only on the npm registry**, never on a host
  the version document names.

## [1.7.0] - 2026-10-04

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 1.7.0 while the registry's latest is 1.6.2, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

### Added

- **The repository is now `mavrovde/viafrei-mcp`** (renamed from
  `viafrei-bridge` on 2026-10-04). GitHub redirects the old address. The npm package
  is still `viafrei`, so `npx -y viafrei` is unchanged. The Glama listing keeps its
  old address until Glama re-indexes the repository under the new name.

- **The Smithery listing is released by the tag, like npm.** A new `Smithery`
  workflow runs after the tag's `Publish` run succeeds: it refuses unless the live
  server reports the tag's version (Smithery scans the server, so a mismatch would
  record another release's surface), publishes `viafrei/viafrei` with a pinned
  Smithery CLI, and waits until Smithery reports the release `SUCCESS`. A manual
  dispatch re-publishes with the same check. The API key is a secret of the
  `smithery` environment, which only `main` may use.

### Changed

- **The documentation, checked against the 1.7.0 catalogue.** The README's "What you can
  ask" gains the questions the 1.7 front page of viafrei.de surfaced, each one a listed
  tool can answer: a motorway jam and the urban motorways (`check_autobahn_traffic`,
  `check_road_status`), a place's address by its name or a coordinate (`find_poi`,
  `describe_location`), and three watches (`watch_situation`: a closure lifted, a region's
  late share at a quarter or more, a DWD warning). What a watch does and does not do is
  written beside them as the catalogue states it: kept in the conversation, shown when
  asked or by a client that supports notifications, no e-mail or SMS, at most 10 per
  conversation for up to 24 hours. The connect section names where each client takes the
  address — VS Code's own `servers` shape among them, which the shared `mcpServers` line
  had wrongly covered — CONTRIBUTING lists every check CI runs instead of five of them,
  and SOURCES names the capture it ships with.
- **Where to find ViaFrei.** A badge row under the README's title (Smithery, npm,
  Glama) and a short section naming the three listings — the npm package, Smithery's
  hosted connection, the Glama directory entry — with SUPPORT asking which of them a
  report came through.

## [1.6.2] - 2026-10-04

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 1.6.2 while the registry's latest is 1.5.10, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string and the capture date moved.

**The first publish since 1.5.10.** 1.6.0 was prepared and merged here but never
tagged, so it never reached npm, and for a day the registry's `latest` stayed at 1.5.10
while the server ran 1.6.x. It changed nothing a client can call, and everything it
carried ships in this version. (1.5.9 was never tagged either, but 1.5.10 overtook it
and carried its content.)

### Changed

- **A README for three readers (#49).** Travellers get seven real answers asked of the
  running server, developers the connect lines for every client and a `curl` walk-through
  of the protocol, businesses what the data is and how it is licensed. Each claim was
  checked against the server before it was written; three it did not back were removed in
  review.
- **The README's catalogue section is generated (#51).** The tools, prompts and resources
  are rendered from `catalogue.json` by `scripts/gen-readme-catalogue.mjs` between two
  markers, checked by `check:readme`, and regenerated by every release proposal, so the
  list on the npm page cannot drift from the snapshot it ships with.

## [1.6.0] - 2026-10-03

**Not published.** This block was merged but never tagged, so `1.6.0` is not on npm;
its content shipped in 1.6.2.

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 1.6.0 while the registry's latest is 1.5.10, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

## [1.5.10] - 2026-10-03

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 1.5.10 while the registry's latest is 1.5.7, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string and the capture date moved.

### Fixed

- **The proposer's same-day self-test no longer reads the older release blocks as the
  new lead.** It sliced the generated block from its heading to the next `###`, and a
  mirror release has no `###` section, so the slice ran on into every block below it.
  Whenever the previous release's lead said the capture date moved, the case failed on
  a correct lead: release/1.5.10 (#45) was red on both Node jobs for that reason alone.
  The slice now also stops at the next `## [` heading, and the case runs a second time
  over a history whose previous block says exactly that, which fails with the old slice.

## [1.5.9] - 2026-10-02

**Not published.** This block was merged but never tagged, so `1.5.9` is not on npm;
its content shipped in 1.5.10.

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 1.5.9 while the registry's latest is 1.5.7, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

## [1.5.7] - 2026-10-02

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 1.5.7 while the registry's latest is 1.5.6, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string moved; the capture date is the same day.

### Fixed

- **The generated release lead no longer claims the capture date moved when it did not.**
  On a day with two releases the snapshot's `capturedAt` stays where it was, and with
  every platform patch mirrored that is the normal path: 1.5.5 and 1.5.6 both shipped a
  lead saying "only the version string and the capture date moved" with the date
  unchanged, and the reviewer wrote the same paragraph about it twice. `recapture()`
  now reads the date before and after the probe's `--write` and the lead and the
  pull-request body say what actually moved; both days are pinned by the self-test.
- **A bot proposal approves its own `pull_request` CI run.** GitHub creates that run for
  a pull request opened with the workflow token and holds it at `action_required`
  without executing it (#39–#41). Observed once, on #40: with the run the workflow
  had dispatched green and that held run unapproved, the merge was refused by the base
  branch policy, and approving the held run by hand is what made the pull request
  mergeable — whether the held run blocks or the dispatched run simply does not count
  toward `main`'s required checks, that observation does not say. The workflow now
  looks for the run (it is created asynchronously), approves it, and falls back to
  dispatching CI when it cannot, reporting "no run appeared" and "the approve call
  was refused" apart, because whether the workflow token may approve at all is not
  yet measured and the first run's log is the answer.

## [1.5.6] - 2026-10-02

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 1.5.6 while the registry's latest is 1.5.5, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string and the capture date moved.

## [1.5.5] - 2026-10-02

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 1.5.5 while the registry's latest is 1.5.4, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**unchanged** — only the version string and the capture date moved.

## [1.5.4] - 2026-10-02

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server it
relays to. The running server reports 1.5.4 while the registry's latest is 1.4.9, so
this release moves the package to the server's number and carries whatever had been
waiting under `[Unreleased]`. Prepared by the `Version sync` workflow: the shipped
reference was re-captured from the running server, and the probe reported the surface
**CHANGED** — the automation knows what moved, not what it means:

- tools: the server has get_departures, the snapshot does not
- tools: get_train_departures differs between the server and the snapshot

What that means, written by a person after reading the diff and asking the server:

- **`get_departures` is new**: scheduled departures from any German public-transport
  stop — bus, tram, U-Bahn, S-Bahn, train, ferry — with line, destination and
  platform, planned times only, a 48 h window and 15 per call, answering from the
  DELFI static timetable (CC BY 4.0). It is the tool for "when does the next bus go",
  for another day, or for a clock time more than two hours away. Asked on 2026-10-02,
  prod answered that the timetable is **not loaded yet** and said so plainly instead
  of inventing a board; `SOURCES.md` records that on the static-GTFS row rather than
  promoting the source to *live*.
- **`get_train_departures` was re-described, not re-shaped**: its description now
  draws the line against the new tool (buses, trams, a non-railway stop, another day
  or a time over two hours away go to `get_departures`), keeps vague later-today
  wording for itself, and sends "is the S1 punctual?" to `check_transit_disruption`
  even though it is rail and about delay. The `station` argument's text adds that a
  bare "Hauptbahnhof" should be sent as-is because the server lists the candidates.
  No argument was added, removed or re-typed.
- The catalogue is **20 tools, 18 read-only**; `SOURCES.md` moves from nineteen /
  seventeen to those numbers, and the live calls a re-measurement would cost from
  fifteen to sixteen, because the tool gained is read-only and not fuel.

### Added

- **A scheduled freshness probe: is the service alive, not merely answering?**
  (`scripts/probe-freshness.mjs`, `npm run probe:freshness`, and the `Freshness`
  workflow every six hours.)

  The gap it closes was real and nothing here could see it. A server can return
  `200` with a correctly shaped body for days while an ingest worker is dead, and
  every existing check survives that: the stub tests prove the bridge's
  **transport**, `check:docs` proves the document matches the **snapshot**, and the
  cut-time probe proves the **surface** still matches. None of them reads the age
  of the data in an answer.

  This asks the running server and judges `_meta.asOf`, which every real-time tool
  carries, against a limit **per tool**. That is not a detail: measured against
  prod on 2026-10-01, autobahn, transit, weather and departures all answered within
  a minute while `check_road_status` was **7.5 h** old, because it blends the BASt
  roadworks feed, which the Mobilithek catalogue declares as **twice daily**. One
  global limit would be either useless for the fast feeds or permanently red for the
  slow one — and a check that is permanently red is a check that gets switched off.

  Each limit sits about an order of magnitude above the source's own **declared
  cadence** rather than above the single reading this was written against, so it
  catches a dead worker and cannot fire on normal variation. 72 h for roadworks is
  roughly six times a twice-daily interval and clears a weekend; 90 min for the
  other four is many times their providers' own floors.

  **The callable set is an allow-list, not a deny-rule**, and the direction is the
  point: with a deny-rule a new entry runs unless it matches, and here the failure
  mode is a licence breach against a provider that can revoke access. Fail-closed is
  the right default on that path, so a tool nobody named is refused.

  **No fuel tool is ever called**, stated separately because it carries the reason
  the allow-list does not: `find_cheapest_fuel` and `find_fuel_station` answer from
  MTS-K / Tankerkönig, which sets a minimum interval per station and limits use to
  answering a consumer's question. A monitoring query is not that. Both guards
  **refuse before any request**, and the fuel arm is not redundant — a self-test
  case adds a fuel tool to **both** lists, which is the realistic way the exclusion
  would be lost, and it is still refused on licence grounds.

  **Scheduled, not on push**, because CI here reaches nothing by design: a
  freshness failure is news about the service, not about the commit, and reddening
  a contributor's push for it would teach people to ignore red.

  **The instrument is proved before it is trusted**, and the workflow runs the two
  steps in that order. The self-test is hermetic — every case against a local stub
  on loopback — and it is the only place the staleness verdict is ever exercised,
  because a healthy endpoint cannot produce a stale payload. So the self-test runs
  **first**: if it fails the instrument is broken, and if the live step fails the
  service is. A monitor whose verdict is never proved reports success about a dead
  service exactly as convincingly as about a live one.

  Three exit codes, because "could not check" and "checked and it is wrong" are
  different answers: `0` every feed inside its limit, `1` a real defect (stale, or
  no `asOf`, or no attribution, or `isError`, or an `asOf` in the future — a clock
  fault must not read as very fresh), and `2` could not check (endpoint, session,
  or a response shape nobody recognises). An unparsable body is deliberately `2`
  rather than `1`.

  Found by its own self-test and fixed: `--json` printed the human summary to
  stdout after the document, so the stream did not parse. Both streams are now
  pinned by a case.

  **Found in review, and it is the case the first draft had no test for.** A
  JSON-RPC *error* — what the server returns for a retired tool or a renamed
  argument, and this watch list hard-codes seven argument names — fell through to
  the no-result branch: **exit 1, every feed printed `STALE`, on a healthy
  service**, and `error.message`, the entire diagnosis, discarded. It is now exit
  **2** with the server's code and message printed, a distinct `?????` label
  because `STALE` is a claim about the *data* rather than about our ability to
  measure it, and a refusal sentence that no longer says the body failed to parse —
  it parsed perfectly. Four assertions cover it, and removing the guard turns all
  four red.

- **The registry is compared with the server every six hours, and a release that
  would close the gap is PREPARED — never performed** (`scripts/propose-release.mjs`,
  `npm run propose:release`, and the `Version sync` workflow).

  The bridge is versioned to match the server it relays to, and until now the only
  thing that noticed the registry falling behind was a person checking by hand: 1.4.9
  sat on prod while npm said 1.4.8 until somebody asked. Every step of catching up
  was mechanical and identical each time — `npm version`, the probe's `--write`,
  `docs:api`, the `## [X.Y.Z]` block, the gates — so the workflow does them and
  pushes the result as `release/X.Y.Z` with a pull request.

  **What it will not do, by design.** It does not merge, tag or publish, for three
  reasons each sufficient alone: the merge needs a reviewer verdict covering HEAD,
  which a bot merging through the API would bypass; an npm version is immutable, so
  a wrong one is forever; and when the server's **surface** changed rather than its
  number, the release note needs a sentence about what the change means, which
  nothing here can write — the 1.4.9 cut carried a licence-relevant fix for exactly
  that case. So the verdict, the merge and the tag stay with a person, and the tag
  publishes as it always has.

  **Four states, each named in the output**, because the workflow branches on them:
  `in-sync`, `awaiting-tag` (main already carries the server's version; the tag is
  the missing step), `drift` (the one that is prepared), and `behind` — the server
  BEHIND the registry, which is exit 1 and proposes nothing, because a downgrade is
  a decision about whether prod rolled back or a publish was premature.

  **Every version string read from the network is checked against `X.Y.Z` before it
  is used anywhere**, since it ends up in a branch name, a commit and an `npm
  version` argument; a prerelease on either side is a refusal. A mutant with the
  guard removed is part of the self-test, so the guard is proved live rather than
  present. Detect **writes nothing**, asserted by hashing the five files it may
  later touch. The server is read through the catalogue probe — one reader of that
  endpoint, `initialize` and the four list calls, no tool invoked — and the probe's
  own WRONG/DATED verdict decides the lead of the CHANGELOG block: DATED says the
  surface is unchanged; WRONG lists what moved and says **a person must describe it
  before this merges**, and the pull request is opened as a **draft**. A failing
  offline gate is also a draft rather than a lost run: the gate's output goes into
  the pull request, where the person who has to act on it will read it.

  A proposal is idempotent across runs — a `release/X.Y.Z` branch already on origin
  is left alone, so a pull request waiting for its review is not joined by a twin
  every six hours — and a CHANGELOG already carrying the block is a refusal. The
  workflow dispatches CI on the branch explicitly, because a push or a pull request
  made with the workflow token starts no workflow by GitHub's rule. **Two
  preconditions are asserted before anything is read**, because each failure would
  otherwise conceal itself: the run must be on the default branch (a dispatch from
  another ref would branch off it and open a pull request carrying its commits), and
  the repository must allow Actions to open pull requests — a setting that is OFF by
  default (and was, here, until 2026-10-02), without which `gh pr create` fails after
  the branch is pushed and the orphan branch then silences every later run. That
  read is administration-class and the workflow token may not be able to make it,
  so it has **three outcomes**: a successful `false` refuses, a failed read is named
  and the run continues, because if the pull request still cannot be opened the
  branch just pushed is deleted again for the same reason.

  The MCP stub the catalogue probe's self-test ran on moved to `scripts/mcp-stub.mjs`,
  and the pass/fail counter both self-tests print through to `scripts/check-harness.mjs`,
  so this self-test shares them rather than carrying copies; the probe's own case
  count is unchanged.

### Fixed

- **The `Version sync` workflow runs the leak sweep on the tree it prepares.** Its
  first real run was this release, and the proposal it pushed carried two bare
  numbers from the new tool's schema text — a minutes-per-day maximum and an example
  stop id — that the public-repo sweep refuses. Nothing in the workflow had asked:
  its three gates compare the shipped files with each other, not whether the
  snapshot may be published. What caught it was the CI run the workflow itself
  dispatched — the pull request's own `pull_request` run never executed, it sat at
  `action_required` — and the step that failed was the publish-hygiene gate on the
  **built tarball**, because `API.md` ships in the package: the numbers were on their
  way into the published artefact, not only into the repository. The sweep now runs
  after the five files are staged, and a finding makes the proposal a **draft** with
  the findings in the pull-request body. That job builds nothing, so it cannot run
  the tarball gate itself: it covers this class of finding, not the exact gate that
  fired. The two numbers are on `numbers.allowed` as the harmless values they are;
  both exist only in text the server controls, so a re-wording upstream makes the
  sweep refuse them as unused — loudly, which is the right direction.
- **`check-sources`' self-test reads its counts off the check's own summary line**
  instead of carrying them: three of its cases said "seventeen" and "fifteen", and
  when the page correctly moved to eighteen and sixteen they went inert — one passed
  without mutating anything — or asserted the previous release's numbers. A mutation
  that changes nothing, or that would change one of two occurrences, is now a
  refusal. The check's own pattern for the re-run sentence accepts "would now mean"
  beside "would still mean", because the count did move this time and the page says
  so.

## [1.4.9] - 2026-10-01

**Mirrors the server.** The bridge is versioned to match the ViaFrei MCP server
it relays to, and prod moved to 1.4.9; this release carries the three changes
that had been waiting under `[Unreleased]` for a number to mirror. The shipped
reference was re-captured from the running server at the cut, and the probe that
did it reported the surface **unchanged** — only the version string and the
capture date moved.

### Added

- **The sources page is now checked against the catalogue snapshot** (`scripts/check-sources.mjs`,
  `npm run check:sources`), in CI and in the publish workflow (#32).

  `SOURCES.md` states counts *about the server* — how many tools it exposes, how many are
  read-only, which are fuel and therefore excluded from its spot check. Nothing compared
  them with `catalogue.json`, which ships in the same tarball and holds the answers, and
  the page spent two releases describing a server it no longer matched.

  **Offline on purpose, and that is what makes it worth having.** Both files already ship
  together, so this needs no network and runs on every push rather than at the cut. It
  would have caught all three defects of the previous entry, including the one that got
  past a first review round: the **derived** call count is computed as read-only minus the
  excluded fuel tools, never read from the prose, because that is the one number on the
  page a reader might act on.

  The licence arm is the one that matters: a fuel tool present in the snapshot and not
  named by the page is a failure, because that exclusion is an MTS-K condition rather
  than a convenience, and a tool counts as fuel-constrained if its NAME says so **or**
  its DESCRIPTION names the provider — measured on this snapshot, both fuel tools name
  theirs in prose and no other tool does, so a rename alone cannot hide one. `npm run
  test:sources` prints the case count; no number is written here, because this entry's
  first draft stated one and it was stale within the round.

  Two limits are pinned rather than assumed. A fuel rule gone inert REFUSES (exit 2)
  instead of reporting an empty excluded set. And a tool renamed away from `fuel` *whose
  description also stops naming the provider* matches neither arm and is not on the floor,
  so that one still fails through the arithmetic, with a message about a call count rather
  than about an unprotected tool. That is the honest reach of two text rules, and the
  weaker behaviour is asserted rather than hoped for.

- **A cut-time probe that compares the shipped reference with the running server**
  (`scripts/probe-catalogue.mjs`, `npm run probe:catalogue`; `--write` re-captures) (#33).

  At the 1.4.6 cut the shipped reference described server 1.3.22 and omitted a tool the
  server exposed. `check:docs` passed throughout — it proves `API.md` matches
  `catalogue.json`, so **a stale pair passes together**. Nothing compared either with the
  server.

  **It is deliberately not a CI step.** This repository's test posture is that CI reaches
  nothing, which is why every other check here is offline; a comparison with the running
  server needs a network call, so this is run by a person at the cut and is the only
  script here that touches the network. It is named `probe:` rather than `check:` so that
  distinction is visible in `package.json`.

  Read-only: `initialize` and the four list calls, **no tool invoked**, session deleted
  afterwards. That is a licence requirement and not courtesy — the fuel source sets a
  per-station floor.

  **Its report distinguishes WRONG from DATED**, because those are the two real histories
  and they need different remedies: 1.4.6's reference omitted a tool, which misleads a
  reader about what they are holding; 1.4.8's had only a stale version string. Reporting
  one as the other would be worse than no probe. Ten self-test cases, none of which touch
  the network — every one runs against a local stub — including both halves of that
  distinction, an empty list refused rather than compared equal, and `--write` proved to
  produce a snapshot the comparator then accepts.

- **`runToolAsync`** in `scripts/tools.mjs`, with the same deadline and refusal as
  `runTool`. The synchronous runner blocks the caller's event loop, so a caller that is
  itself serving the child cannot use it — the probe's self-test serves a stub in-process
  and spawns the probe against it, and every case deadlocked until this existed. Added to
  the one `SPAWNERS` array the bare-name sweep derives from, so it is covered by the same
  rule as its sibling rather than being a quiet exemption.

### Fixed

- **Both CI deprecation warnings, in both workflows.** `build-and-test` was emitting two
  notices: the Node-20 runtime of `actions/checkout@v4` and `actions/setup-node@v4` is
  deprecated and GitHub is already forcing those actions onto Node 24, and the
  `ubuntu-latest` label migrates to Ubuntu 26 from 2026-10-19.

  **The warning named one workflow; the measurement named two.** `publish.yml` pinned both
  actions by commit sha, which looked like the careful half of the repository — but
  `action.yml` at each of those pinned shas declares `using: node20`. So the workflow that
  publishes to npm was on the deprecated runtime too and said nothing about it, because a
  sha pin does not report its own age. A fix confined to `ci.yml` would have cleared the
  log and left the publish path exactly where it was.

  Both files now pin the same runner image, `ubuntu-24.04`, and the same two actions by
  sha: checkout **v7.0.1** and setup-node **v7.0.0**, resolved from the API rather than
  transcribed, and each verified to declare `using: node24` at the sha actually pinned —
  which is what closes the notice rather than deferring it. That also leaves one version
  of each action in the repository instead of two.

  **v7, not v5, and it is a three-major move.** v5 clears today's warning and leaves this
  repository two majors behind the same deadline. The first draft of this entry described
  v7.0.0's release notes and called them the only behaviour change — true of that release,
  false of the upgrade, and the paragraph's whole job is to justify the size of the jump.

  The jump was therefore checked mechanically instead, which is shorter and re-runnable:
  **diff the declared input sets at the two shas.** Across v4.4.0 → v7.0.0 setup-node
  removes exactly one input, `always-auth`, and adds `package-manager-cache`; checkout
  removes and adds none. Between them the two workflows pass four inputs — `node-version`,
  `registry-url`, `cache` and `fetch-depth` — and all four are still declared, so the
  `registry-url` → `.npmrc` path the publish depends on is intact.

  The breaking changes the intervening majors do declare are inert here, by enumeration
  rather than by assumption: setup-node v5's automatic package-manager detection and v6's
  narrowing of it to npm cannot apply, because both jobs pass `cache: npm` explicitly and
  this `package.json` has no `packageManager` field; checkout v5's minimum runner version
  (2.327.1) is far below what GitHub-hosted runners run; checkout v7's refusal to check out
  a fork's head applies to `pull_request_target` and `workflow_run`, neither of which
  appears anywhere under `.github/`; and setup-node v7's removal of the dummy
  `NODE_AUTH_TOKEN` export is an **improvement** on this path — that variable appears
  nowhere in either workflow, and upstream's own pull request says the dummy value could
  corrupt an `.npmrc` during an OIDC publish, which is how publishing here works.

  One is named rather than waved past, because it touches the publish gate. checkout v6
  moved the persisted git credential into a separate file, and `publish.yml` runs one git
  command that touches the remote after checkout: the `git fetch origin main` the
  tag-containment guard needs (the step's other two, a `rev-parse` and a `merge-base`, are
  local). This repository is public, so that fetch succeeds with or without a credential;
  and if it ever did not, the guard exits **2** and refuses to publish rather than
  publishing a commit `main` does not contain. Fail-closed, so the bad outcome is a blocked
  release and never a wrong one. It is also the one step a `workflow_dispatch` dry run
  cannot exercise, since the guard is gated on a tag.

  A floating tag is what hid this, so nothing here floats: all four `- uses:` lines in the
  repository are now `@<sha> # vX.Y.Z`, and neither `runs-on` is a label that can change
  under a workflow nobody re-read.

  Written while prod and the registry were both at 1.4.8, so this said "no version bump:
  there is no number to mirror". Prod moved to 1.4.9 before the cut, so the number now
  exists and this ships under it.

- **`SOURCES.md` claimed a measurement that stopped being true, and the stale half is
  a licence condition.** The page said its status column was measured by calling
  "fifteen of the server's sixteen read-only tools — every one except
  `find_cheapest_fuel`". As of the 2026-09-29 capture shipped alongside it, the server
  exposes nineteen tools, seventeen of them read-only, and — this is the part that
  matters — a **second** fuel tool, `find_fuel_station`.

  The exclusion of `find_cheapest_fuel` is not a convenience: MTS-K sets a minimum
  interval per station and its terms make needless querying a real risk to the access
  itself. That reasoning applies to `find_fuel_station` identically, and the page did
  not name it, so a reader following the page's own method would have called a fuel
  tool the page meant to exclude.

  The measurement is now scoped to the date and the server it was taken against, the
  growth since is stated, and **both** fuel tools are named as excluded. It is
  deliberately **not** re-run: that would still cost **fifteen** live calls against
  real providers to re-confirm statuses already known — the same fifteen as at the
  original measurement, because the one read-only tool the server gained is the
  second fuel tool and is excluded. Sixteen minus one was fifteen; seventeen minus
  two is fifteen again. Dated on purpose, and said out loud — a measurement carried forward under a present-tense sentence is
  the failure that section exists to avoid.

  Not released on its own: when it was written prod was at 1.4.8, already published, and
  putting the package a patch ahead of the endpoint it relays to would have been worse than
  waiting. It rode the next version sync, which is this one.

## [1.4.8] - 2026-09-29

**A version-sync release.** The bridge is published at the version the ViaFrei server
is serving, so that `npx viafrei@X.Y.Z` and the endpoint it relays to are named by one
number. `mcp.viafrei.de` moved to `1.4.8`, so the bridge follows. 1.4.7 is absent from
the registry for the same reason 1.4.0–1.4.5 were: that platform version carried no
bridge change.

**Nothing in the bridge changed at all** — not the runtime, not the tooling, not a
gate. The diff against 1.4.6 is the three version fields plus the re-captured API
reference. If 1.4.6 works for you, this is the same code under a number that matches
the server.

### Changed

- **The API reference is re-captured at 1.4.8** (`API.md`, `catalogue.json`). Unlike
  1.4.6's re-capture, this one is only a date and a version string: the server's
  surface did **not** change between 1.4.6 and 1.4.8. Verified rather than assumed —
  the same 19 tools, 10 resources, 2 resource templates and 9 prompts, with no tool
  added or removed, no description altered and no `required` list moved, compared
  field-by-field against the stored snapshot before the new one was written.

  That distinction is the whole reason this entry says so out loud. At 1.4.6 the
  shipped reference was *wrong* — it omitted a tool the server exposed. Here it was
  merely *old*. The two need different remedies and only one of them is honest in each
  case, so which one applied is recorded rather than left for a reader to guess.

  Captured read-only: `initialize`, `tools/list`, `resources/list`,
  `resources/templates/list`, `prompts/list`. No tool was invoked, so no data provider
  was contacted, and the session was deleted afterwards. The two substitutions the
  snapshot documents are unchanged and asserted on the way in and out: 19 of 19
  `$schema` URIs dropped, exactly 2 long patterns stored as `patternLength`.

## [1.4.6] - 2026-09-29

**The version number is prod's, not this package's own count.** The bridge is released
at the version the ViaFrei server is actually serving — `mcp.viafrei.de` reports
`1.4.6` — so that `npx viafrei@X.Y.Z` and the endpoint it relays to can be named by
one number. That is why this release skips from 1.3.22 to 1.4.6 with no 1.4.0 through
1.4.5 on the registry: those platform versions carried no bridge change.

The shipped API reference is re-captured from that same server, so the package, the
endpoint and the documentation all name 1.4.6. It had been left at a 1.3.22 capture,
which review caught.

Nothing in the bridge's own runtime behaviour changed. Every flag, every environment
variable, every exit code and every message is what 1.3.22 shipped. What changed is the
machinery around it — two gates the 1.3.22 release wanted and could not have, one because
the failure it prevents happened *during* that release, and one that had been kept in step
by hand since 1.3.15 — plus seven refactors and one documentation fix.

### Added

- **Every external program these scripts run now has a deadline** (`runTool` in
  `scripts/tools.mjs`, `npm run test:tools`), because on 2026-09-28 one of them stopped
  returning and nothing noticed.

  A `git` call inside the tarball gate's self-test hung on a GitHub runner. The job had
  no timeout either, so it ran for **1 hour 49 minutes** before being cancelled by hand;
  the publish job hit the same stall and sat for 15 minutes with a tag already pushed.
  Both stopped after the same case and the Node 22 job of the same commit passed, so it
  reproduces rather than being a one-off (#25).

  **A hang is the one failure mode everything else here is built to prevent.** These
  scripts refuse by name, prove their controls can say no, and treat a check that read
  nothing as a failure — and a hung subprocess defeats all of it at once, because it
  cannot be told apart from work in progress: no exit code, no message, and a log that
  simply stops. There is now no unbounded external program in `scripts/`: every one goes
  through a single wrapper with a 120-second default, roughly 120 times the slowest
  legitimate call here. No count is written down — the bare-name sweep is the instrument,
  and it fails if a call appears that does not go through the wrapper. (This branch
  CONVERTED 22 sites across six files; that is a figure about the change, not an
  inventory of the tree, and an earlier draft of this sentence used it as both.)

  Only a **timeout** is translated, into a refusal naming the program, its arguments and
  the limit. Every other failure is re-thrown untouched, because each gate decides
  "refused" from `status`, `stdout` and `stderr` on the thrown error, and wrapping those
  would break the thing the gates measure. Both halves are asserted.

  **Renaming the call sites nearly disabled the gate that watches them.** The bare-name
  sweep looked for `execFileSync(`; routing 22 calls through `runTool(` would have left
  it green over the whole set while covering none of it — the exact silent-hole failure
  that file exists to refuse. It is caught structurally now: the function names live in
  one `SPAWNERS` array that both the sweep and its own precondition are derived from, so
  the two cannot drift again. The only reason this was noticed is that the precondition
  went red on its own when it found zero spawning files.

- **A gate on the manifest and lockfile versions** (`scripts/check-versions.mjs`,
  `npm run check:versions`), in **both** workflows (#18).

  Cutting 1.3.15 left `package.json` at `1.3.15` while `package-lock.json` still said
  `1.3.12`, on a tree seven review rounds had confirmed, and every gate passed. The
  measured reason: **`npm ci` does not compare the root `version` field at all** —
  checked on npm 11.19.1 and on the 12.0.2 the publish workflow pins — so nothing in
  build, test, pack or the tarball gate reads that pair. It has been kept in step by hand
  ever since, and 1.3.16 and 1.3.22 each said so in their commit messages. "Done
  deliberately" is the failure mode, not the remedy.

  It lives in `ci.yml` as well as `publish.yml` so the drift surfaces on the push that
  introduces it rather than at the tag, when the only remedy is a new version. Its exit
  codes are distinct on purpose — **2** could not run, **1** ran and disagreed — so "I
  could not read the lockfile" can never look like "I read it and was satisfied". Its
  self-test covers the mutant #18 asks for and the one that would otherwise agree about
  nothing — three ABSENT fields are all equal to each other. No case count is written
  here; `npm run test:versions` prints the one to trust.

### Changed

- **All seven `javascript:S3776` cognitive-complexity findings are gone** (#19), measured
  on the push rather than claimed: seven CRITICAL findings on `main` before, **zero**
  after, and zero new issues of any rule. `parseOptions` 22, `remote.onmessage` 18,
  `checkManifest` 20, the tarball gate's `main` 31, `tokenCandidates` 18, `decodings` 18
  and `scanFile` 27 are each split by concern, and every extraction MOVED lines rather
  than rewriting them. No behaviour change — that is the point of the entry being here
  and not under Fixed.

  The refactor exposed five things nothing was testing, each proved by deleting it and
  watching the suite stay green: `-h` had no case at all; `setProtocolVersion` had none,
  so the negotiate-down test asserted that the bridge *complains* about a version and
  never that it *applies* it; half of one error sentence was unreachable because every
  fixture carried a `supported` list; a dependency check's early exit could be deleted
  because every private-scope fixture also happened to be a valid range; and
  `"is this a listed private name?"` was written out by hand **three** times in
  `rules.mjs`, in the file that decides whether a commit may be published. All five are
  closed. The gate self-test went from 107 cases to 110.

- **Both workflow jobs carry `timeout-minutes: 15`** (#25). There was no timeout on any
  job, so GitHub's default six hours applied — which is how a hung step ran for nearly
  two. Fifteen minutes is nine times the observed duration of a successful run (~100 s
  for CI, ~95 s for publish), so it cannot fire on a slow-but-working build, and it ends
  a hung one in minutes.

- **`publish.yml` refuses a tag whose commit `main` does not contain** (#18). A tag alone
  decides what is published, so a tag pushed from any branch would have published from
  it. The ancestry is answerable because the checkout is already full-depth, and the ref
  is fetched explicitly so an unresolvable `origin/main` is an error rather than a skip.

- **The `npm` deployment environment now says what it gates and why it has no protection
  rule** (#18): it is the OIDC subject npm's trusted publisher is configured against, so
  it is part of the credential, and it has no required reviewer deliberately — the
  release is already gated by a verdict covering HEAD and by every gate running against
  the exact tarball uploaded. Recorded so "no rule needed" is distinguishable from
  "nobody looked".

### Fixed

- **The shipped API reference described the wrong server.** `API.md` and
  `catalogue.json` both ship, and both still said `viafrei 1.3.22` from a 2026-09-28
  capture — in a package published as 1.4.6, whose whole point is that the package and
  the endpoint are named by one number. Found in review, and it was not merely dated:
  re-capturing from `mcp.viafrei.de` shows the surface genuinely moved. The server
  exposes a nineteenth tool, `find_fuel_station`, that the reference did not mention at
  all, and `find_cheapest_fuel` and `check_transit_disruption` have new descriptions.

  Re-captured read-only — `initialize`, `tools/list`, `resources/list`,
  `resources/templates/list`, `prompts/list`, no tool invoked, so no data provider was
  contacted — and the session was closed afterwards. The two substitutions the snapshot
  documents are unchanged and were asserted rather than assumed: every tool's `$schema`
  URI is dropped (19 of 19), and the two 288-character date patterns are stored as
  `patternLength`.

  **No gate could have caught this**, which is the part worth keeping. `check:docs`
  passed throughout: it proves `API.md` matches `catalogue.json`, so a stale pair passes
  together. Nothing in this repository compares the snapshot against the running server,
  and `npm ci`-style version agreement cannot see it either. The reference's currency is
  checked by a person at the cut, and that is now a step rather than a habit.

- **`SOURCES.md` printed an attribution string the server had stopped sending** (#332).
  The shipped document is what a reader consults to know whose data they are looking at,
  so a stale attribution line there is wrong in the one place it matters.

- **Every push ran CI twice** (#23). `push: branches: ['**']` and `pull_request` both
  fired for a branch with an open pull request, so one push ran the whole matrix twice —
  four `build-and-test` jobs for two Node versions, doubling the wait and the minutes for
  no added signal. `push` is now `main` only; everything else arrives through its pull
  request. The cost is named in the workflow rather than discovered later: a branch pushed
  with **no** pull request now gets no CI. That is the right trade here — the flow is
  push-then-open-immediately, the reviewer reads local commits before the push, and the
  publish workflow re-runs every gate against the tag regardless.

- **Four README links resolved on the package page but not inside the tarball** (#23).
  `README.md` ships and linked to `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, `SECURITY.md`
  and `SUPPORT.md`, none of which do. Three were pre-existing — verified in the published
  1.3.15 tarball — and `SUPPORT.md` was added by 1.3.16, so that release made an existing
  condition one worse. npm rewrites relative links in the rendered README to the
  repository, so it only bit someone reading an unpacked tarball. All four are now
  absolute, which is the honest form: a link that means "the repository" says so, and it
  survives any packaging change. The two that remain relative, `API.md` and `SOURCES.md`,
  are files the tarball carries — and that is now **asserted by the tarball gate**, which
  reads the README *inside* the built tarball, extracts every relative Markdown link and
  fails if one is not among the shipped paths. So the fifth such link is caught rather
  than noticed three releases later. An earlier draft of this sentence said "asserted"
  when nothing asserted it, which is the third time an entry in this file has claimed a
  mechanism the tree did not contain; this time the mechanism was written instead of the
  sentence being softened.

  The rule then arrived with **no case in the gate's own self-test**, and the suite's case
  count stayed where it was, which is how the review found it: a count that does not move
  when a rule is added is the suite saying so. It now has two cases, because the rule's
  first draft could not see an ANCHORED link — `](CONTRIBUTING.md#merging)` to a file the
  tarball does not carry passed silently, and that is the likeliest fifth link there is.
  Each was proved red on its own: neutering the rule fails both, and restoring the
  anchor-blind capture fails only the anchored one.

- **Two comments carried counts that read as inventories** (#23). `scripts/tools.mjs` said
  "TWENTY sites were changed in all" where twenty was what one commit changed, not what
  the tree holds; it now says so. `scripts/tools.test.mjs` said a third caller of the
  shared precondition arrived "within the week" when it arrived the **same day**, which is
  the harder version of its own point.

### Deliberately not done

- **`javascript:S2187` on every self-test** (#23, item 1) — *cannot be done from the
  repository.* SonarCloud reads `scripts/*.test.mjs` as test files, finds no framework
  assertions, and reports "add some tests to this file or delete it" at BLOCKER on each.
  There are **five** as of this branch, because the version gate above brings its own — so
  this work adds a file to the class it is declaring unfixable, which is the part worth
  knowing before the next self-test is written.
  Measured: analysis here is **Automatic** (no scanner step in any workflow) and
  `api/settings/values` returns no `sonar.tests` or `sonar.test.inclusions`, so the test
  patterns live in SonarCloud's own UI and changing them needs a token this repository
  does not hold. A `sonar-project.properties` was **not** added, because Automatic
  Analysis may ignore it and a config file that silently does nothing is worse than the
  finding. The two real options are a UI change to the test patterns, or renaming the
  convention to `*.selftest.mjs` — which touches `package.json` scripts, CI steps and the
  sweep that counts them. The quality gate passes on all five conditions either way.

- **The four remaining bare `.sort()` calls** — left, and named so the next person is not
  ambushed. SonarCloud raised `javascript:S2871` (CRITICAL, type BUG) on the `.sort()` in
  `relativeMarkdownLinks` and took the new-code reliability rating to D against an A
  threshold, which is a required check. The line's behaviour was never wrong — every
  element is a string and code-unit order is what is wanted — but the round-3 refactor
  moved the expression into a new exported function, so a pattern older than this branch
  became *new code* and failed a gate it had never been measured by. That is the trap, and
  it is still loaded four times over:

      git grep -n '\.sort()' -- '*.mjs' '*.ts' | grep -v '^\S*:[0-9]*: \*'

  finds them in `scripts/check-tarball.mjs`, twice in `scripts/tools.test.mjs`, and in
  `test/relay.test.ts`. All four are string arrays and all four are correct today; none is
  in this PR's new-code period, so none fails the gate now. **Converting them here would
  add three files to a diff that is already fifteen**, so they are recorded instead: the
  next PR that so much as moves one of those lines should expect a CRITICAL BUG on code it
  only touched, and should fix it in that PR rather than discovering it from a red required
  check after the push, which is how this one was found.

  Not `localeCompare`, whichever PR does it. It is what the rule suggests and it is wrong
  here twice: it reorders (`B a` becomes `a B`) and it is locale-dependent (`ä` sorts before
  `z` under `en`/`de` and after it under `sv`), so a gate's output would depend on the
  runner. The comparator added here says only what the default already did, and the order
  is pinned by a case in the self-test.

- **A shared assertion harness for the self-tests** (#23, item 5) — declined, on the
  issue's own condition. Each self-test defines its own `check()`/`refuse()` pair, and the
  issue says to unify them only if it can be done without weakening the per-file refusal
  wording. It cannot, cheaply: the refusals deliberately name different builders and exit
  by different routes, and that difference is load-bearing — it is what tells a reader
  which fixture failed. The duplication is seven small functions across five files — four
  define `check()`, three define `refuse()` — not the eleven-line block that caused the
  3.1% duplication failure `fixture-root.mjs` was extracted to fix.

### Note on a count in the 1.3.16 entry below

That entry says the tool sweep reads "thirty-two source files". It now reads **34**,
because this work adds two. The published entry is **left alone**: it was measured at
that release and editing a shipped block to keep a number current is how a changelog
stops being a record. The figure to trust is the one `npm run test:tools` prints, which
is why nothing here states a total either.

## [1.3.22] - 2026-09-28

**A fresh snapshot of the production server, and the version number that goes with it.
Nothing else, and the diff is the evidence: outside this entry the release is nine
insertions and nine deletions, every one of them a version string or a date** — four in
`API.md`, two in the snapshot, one in the manifest and two in the lockfile.

The service moved from 1.3.16 to 1.3.22 in six patch releases while this package sat at
1.3.16 — one of which carried no runtime code and was never deployed, so five
deployments. **None of them changed the LISTED surface**: the tools, resources, templates
and prompts a client is offered, which is what this package documents and all a list
method can show. It is not a claim about what a read returns, and one of the five did
change that — 1.3.19 corrected an attribution resource's contents. That is why nothing in
`API.md` moves except its header. Measured rather than assumed: the live server was asked to
describe itself again and the answer was compared, field by field, against the snapshot
shipped in 1.3.16 — every tool name, title, description and annotation, every input
schema including each parameter's type, bounds and pattern, all ten resources, both
resource templates, all nine prompts, the server's own instructions, and the advertised
capabilities. **Zero differences.** The five deployed releases were server-side data and
rendering fixes: a Bundesland decided by the order map extracts had been loaded in, an
attribution resource that claimed we hold nothing from a source we serve, a batch of
defects closing the 1.3 milestone, and a place answer for "Munich" restored. The sixth,
1.3.17, says in its own block that it carries no runtime code and is not deployed.

So this release is worth exactly one thing to a reader, and it is worth being plain about
which: the document in the package now says it was captured on 2026-09-28 from server
1.3.22, rather than on 2026-09-27 from 1.3.16 — one day and six version numbers. A dated
snapshot whose version is behind invites the reader to wonder what has changed since, and
here the answer is nothing, which they can only know if the snapshot says so.

**No behaviour changes.** `dist/` is built rather than committed and no file under `src/`
has changed since the 1.3.16 tag, which is the evidence for the claim. No flag, default
or exit code moves. Two of the seven `files` entries change — `API.md` and
`CHANGELOG.md` — and the tarball still holds 21 paths.

### Changed

- **`catalogue.json` re-captured** from the production server on 2026-09-28 over protocol
  `2025-06-18`: `initialize` plus `tools/list`, `resources/list`,
  `resources/templates/list` and `prompts/list`. **No tool was invoked**, so no upstream
  provider was contacted — listing is metadata, calling is traffic, and one provider
  behind this service puts the access itself at risk if queried needlessly. The same two
  substitutions its own `$comment` documents were applied again and asserted rather than
  trusted: 18 per-tool `$schema` declarations dropped, and the two 288-character
  ISO-8601 date patterns stored as their length, at `get_train_departures.when` and
  `watch_situation.until`. Both counts were asserted by the one-off script that made the
  capture, which refused to write the file unless they came out exactly so — **not** by
  anything this repository carries. An earlier draft of this sentence said "the capture is
  refused", present tense, which reads as a standing property of the tooling and would
  send a reader looking for a gate that is not there. There is no capture script here, and
  re-capturing is a deliberate act performed by hand.

- **`API.md` regenerated**, which under `npm run check:docs` it has to be. The only lines
  that differ are the capture date in the header paragraph, the server version in the
  table, the captured-from line, and the footer — because the server said the same thing
  it said the day before.

### A note on version matching, because 1.3.16 made a promise this release cannot keep

1.3.16 argued its number should match the running service so that "somebody comparing the
two now reads one number instead of wondering which is behind". That argument does not
survive contact with how fast the service ships: production went 1.3.16 → 1.3.18 → 1.3.22
in under two hours, twice while this release was being measured. A package cannot track
that, and pretending otherwise means every publish is stale on arrival.

What this package can honestly say is what it now says: the snapshot carries the version
and date of the server it was taken from, and the document names the running server as the
source of truth for anything newer. The numbers agree today because this release chose
once more to make them agree — it stepped over 1.3.17 to 1.3.21 to land on production's
number, which a reader comparing this version with the previous one in the registry can
see for themselves. Calling that a coincidence would be the same overclaim in a smaller
font. It is the last time alignment is a reason to cut a release: from here the snapshot's
own version and date carry that information, and no release should be cut for the sole
purpose of making the numbers agree.

## [1.3.16] - 2026-09-27

**This is the release that delivers the licence corrections to the people the
licences point at.** `NOTICE` is the file Apache-2.0 § 4(d) makes every downstream
redistributor carry, and until this publish the corrected text existed only in the
repository: the 1.3.15 tarball on the registry still carries the previous wording. So
publishing is not a side effect of the correction, it **is** the correction — which
is the whole reason this release exists, because nothing in `dist/` changes.

The number matches the running service rather than counting the changes here.
Production answered `initialize` with `1.3.16` when it was asked on 2026-09-27, and
this package is the bridge to that server, so somebody comparing the two now reads
one number instead of wondering which is behind.

**No behaviour changes.** `dist/` is built rather than committed, and no file under
`src/` has changed since the 1.3.15 tag — which is the evidence for the claim, since
a diff of an untracked directory would be no evidence at all. So no flag, default or
exit code moves. **Six** of the seven `files` entries do change —
`README.md`, `LICENSE`, `NOTICE`, `SOURCES.md`, `CHANGELOG.md` and the new
`API.md` — and the tarball goes from twenty paths to twenty-one. (Six *entries*,
not six files: `dist` is a directory.)

This paragraph has now been wrong twice, which is worth leaving on the record
rather than tidying away. The first draft called these "the repository's own
development scripts" and said the next tarball would differ in two files — true of
the first change here, false once the licence work landed beside it. The second
draft said **four** files and omitted `LICENSE` — and the commit that wrote that
sentence is the same commit that changed `LICENSE`, so it was false at the moment
it was written, in the paragraph written to correct a false count. The count moved
once more at the cut, because `API.md` joined `files` in this release. Every
version of it has been computed from `package.json`'s `files` intersected with
`git diff --name-only v1.3.15..HEAD`, with the path count from `npm pack --json`,
rather than counted by eye — which is the only way this sentence has ever been
right.

### Added

- **A sweep that keeps the twenty-first call site from being written by accident**
  (`scripts/tools.test.mjs`, `npm run test:tools`, and a step in CI). Eighteen
  cases: what `resolveTool` accepts and refuses, that its directory list is
  root-owned and not group- or other-writable (the property the module relies on,
  rather than the list that is supposed to have it), that its contents cannot be
  extended at runtime, that an `npm_execpath` which is absolute, real and readable
  but not npm is refused, and then a sweep of all thirty-two source files,
  walked recursively, for a spawn whose program is a bare quoted name.

  It carries three preconditions, because a gate whose input is absent reports
  success about what it never read: **every** source root must have contributed a
  file and an unreadable root is a failure rather than an absence; the expression
  must locate a program argument in a real file of this repository, proved by
  putting a real call's program back to a literal in memory and requiring it to be
  found; and it must go red on a planted bad call, with the fixtures assembled at
  runtime so no literal in this file can satisfy its own sweep.

  Both of the last two exist because the first drafts did not do what their own
  comments claimed. The floor was a floor on the *sum*, and `scripts` and `test`
  clear it between them — so `src/` could be deleted entirely and the run still
  printed ok at 21 files. And the "it can see a call" precondition evaluated the
  real expression only on the negative case; the positive half used a different,
  simpler pattern and never asked the real one to read a file.

  Proved the way a gate has to be: one real call site reverted to a bare name
  turns the sweep red, one source root removed turns precondition 1 red, and the
  files were restored byte-identical afterwards.

- **[API.md](API.md): a reference for all 18 tools, generated rather than written.**
  `catalogue.json` is what the production server answered when it was asked to
  describe itself — `initialize` plus `tools/list`, `resources/list`,
  `resources/templates/list` and `prompts/list`, captured on 2026-09-27 from
  server `1.3.16`. `scripts/gen-api-doc.mjs` renders the document from it
  (`npm run docs:api`), and `npm run check:docs` in CI fails if the two have
  drifted. Every tool description in it is the server's own text, verbatim,
  because that text is what an assistant reads when it decides which tool to
  call — paraphrasing it would document a different server.

  **No tool was invoked to produce the snapshot.** Listing is metadata; calling is
  traffic, and one of the providers behind this service sets a floor on how often a
  station may be queried, with the access itself at risk if it is exceeded. The
  capture is therefore five list methods and nothing else.

  **What generating it does and does not fix**, because README.md already argued
  the opposite case and that argument was right. Drift between the document and the
  snapshot is now impossible to keep — CI regenerates and compares. Drift between
  the snapshot and the live server is not fixed by anything, because a capture is a
  point in time. So API.md's own header says it is a dated snapshot, carries the
  date, and names the running server as the source of truth — in that file and not
  only in README.md. Both of them ship in the tarball, so that is not the reason;
  the reason is that a qualification has to travel with the document it qualifies,
  because somebody who opens the catalogue to look up a parameter has no occasion
  to read the page beside it.

  Two substitutions in the snapshot, both recorded in its own `$comment` rather
  than left as silent differences from what the server sent: the 18 per-tool
  `$schema` declarations are dropped as one constant repeated 18 times, and two
  288-character date patterns are stored as their LENGTH. The second was forced by
  the leak sweep and the interesting part is which side gave way — such a regex
  spells its arithmetic as character classes of selected digits, which a digit-run
  scanner cannot tell from a five-digit internal value. Both remedies on the
  sweep's side would have been falsehoods: narrowing the scanner weakens it for
  every file, and an allow-list entry would record that a character class is a
  number this project publishes. So the text that cannot be scanned is not stored.
  Nothing is hidden by it — the document already summarised a pattern over 60
  characters by its length, and the server hands anyone the full expression.

  One parameter is an object whose seven keys each carry their own bounds, and the
  first draft rendered it as a dash in both the default and the constraints
  column — the table's strongest claim broken on the row with the most to say. The
  cause defeated the safety net as well: `properties` sat in the set of keywords
  the renderer treats as handled, so the fallback that lists an unrecognised
  keyword as a bare name never fired. The keyword was known; it was simply never
  rendered.

- **A self-test for the API-reference generator** (`scripts/gen-api-doc.test.mjs`,
  `npm run test:docs`, and a step in CI). Its cases include the drift check refusing a
  hand-edited file, never writing during `--check`, and naming `docs:api` when the
  document is absent; eight snapshot mutations each refused with a named reason; a
  malformed `required` rendering rather than throwing; a planted nested `default`
  reaching the document; a union type in a table cell and in a bullet; an
  array-of-scalar; and the reported line count agreeing with `wc -l`. The run prints
  the total, which is the number to trust — this file has been wrong about counts
  more than once, so it states none here.

  It exists because the generator was the only script here making claims with nothing
  checking them, and the same six mutants were being re-run by hand across three
  review rounds — a check performed by remembering is not a check. It also earned
  itself immediately, by catching two defects nothing else could:

  The whitespace-flattening expression, rewritten to remove a super-linear
  backtracking pattern, **was not equivalent to what it replaced.** It handled only
  spaces and tabs beside the newline, so a `\r\n` line ending would have left a stray
  carriage return in the document. API.md regenerated byte-identical, `--check`
  passed, every gate was green — because this snapshot contains no CRLF. An output
  comparison can only speak about the input it was given, so the test compares the two
  **expressions** over every string up to length four drawn from a whitespace-heavy
  alphabet, plus random longer ones, and asserts first that the alphabet can expose
  the bug that shipped.

  And a **union type was escaped twice**: `typeOf` joined with an already-escaped pipe
  and the cell renderer escaped that pipe again, giving `string \\| null` — a literal
  backslash, and a bare pipe left to end the table row early. In a bullet, which is not
  a table, it produced a stray backslash instead. No tool in this snapshot declares a
  union type, so neither was reachable and no comparison of documents could have found
  it. Escaping now happens in one place, the one that knows it is writing a table cell.

- **[SUPPORT.md](SUPPORT.md)**, so GitHub's issue chooser has somewhere to point:
  where a question, a wrong answer and a security report each go, and what makes a
  report actionable.

- **README gains a Documentation table and five worked use cases** — a motorway
  briefing, a broken commute including a station lift that is out, an EV weekend, a
  dispatcher's morning brief, and a local-guide agent — each named by the question
  it answers rather than by the tools it calls.

### Changed

- **One entry of 13 characters left the leak sweep's private-name list, under that
  list's own rule 1.** The rule is stated in `scripts/rules.json`: an entry must not
  be a substring of text this repository legitimately prints, because such an entry
  can never be satisfied, and the only ways out are deleting it or narrowing the
  scanner — which is strictly worse. There is no mechanical test for it; the sweep
  going red *is* the test, and it went red. Declared narrowing: one spelling of 13
  characters is no longer matched anywhere. The list's second rule is not engaged,
  which decides that nothing else follows: the audit recorded in that file says
  nothing on the list is from the class whose harm is confirming a guess —
  credentials, tokens, session or contract identifiers, access-granting hostnames,
  personal data — so there is no rotation and no rename here.

  Recorded that way on purpose, and it is a change of practice rather than of
  style. The two removals recorded under 0.0.9 described what the entries were
  ABOUT, and taken together those descriptions narrowed the candidate space for a
  live entry further than a hash does — the same caption failure the number
  allow-list refuses on the facing page. The file now ends with the ruling: record
  the rule, the lengths and the narrowing, never the subject. This is the first
  entry written under it. The older wordings stay where they are, because editing
  a published file does not unpublish it.

  Coverage was asked of the change rather than asserted, since going from six
  entries to five must not leave the sweep reporting PASS about what it no longer
  looks for. The matcher was exercised per slot without needing any real name:
  the list replaced by five planted names, each planted in text, five reds
  required, and a negative control that stays clean. The sweep also prints the
  list's size on every run, so the change is visible rather than silent, and the
  gate self-test still refuses an emptied list. The window `minTokenLength` and
  `maxTokenLength` is unchanged at 7 and 15: both are stored literals, neither is
  derived from the list, and the removed entry sat at neither bound, so no
  published number narrowed.

- **`numbers.allowed` admits four values the SERVER publishes about itself** — two
  inside tool descriptions and two as bounds in its own input schemas — under one
  general rule written into that file rather than a caption each, because a caption
  per value is the construction the list exists to avoid. It is safe to state in
  general terms because the sweep already refuses an allowed number that occurs
  nowhere in the tree, so an exemption cannot outlive its reason.

- **Four statements about other people's licences were wrong, and they are the kind
  a reader acts on.** Every one was verified against its own source before it was
  changed, and each correction says that an earlier version had it wrong rather than
  quietly reading better.
  - **Share-alike reaches adaptations, not aggregations.** `SOURCES.md`, `NOTICE`
    and `README.md` all said DELFI data must not be blended into a result under a
    different licence. CC BY-SA 4.0 art. 3(b) is expressed only over Adapted
    Material (art. 1(a)); showing licensed data beside another source's data is an
    aggregation, and Creative Commons states in terms that the condition "applies
    only for works considered adaptations under copyright law, not simply in
    collections with other works". Worse than generous in two ways: art. 3(b)(3)
    forbids imposing terms that restrict rights the licence grants, which is what
    telling you an aggregation is forbidden does — and the rule as written condemned
    this service, since a weather answer can name `["dwd","osm"]`.
  - **The DELFI licence version was sourced to nothing.** Measured at both levels
    on 2026-09-27: the GovData record for the realtime feed carries the unversioned
    licence URI and an empty dataset-level licence, and the national access point's
    own metadata reports the same unversioned term. The publisher's sibling feeds in
    the same catalogue *are* versioned, so it states a version when it means one.
    The page now names the family, shows the evidence, and says to treat the
    share-alike as applying regardless — because the version decides what a
    recipient may put on a derivative (art. 3(b)(1)), and 3.0 unported has no
    express database-rights clause where 4.0 art. 4 does.
  - **§ 7 DWD-Gesetz prescribes a duty, not a wording.** Fetched verbatim: the
    section is headed *Quellenschutz*, requires distribution to be "nur unter
    Angabe der Quelle zulässig" and sets no text — and its second sentence adds
    that fuller protection under the Urheberrechtsgesetz "bleibt davon unberührt",
    so attribution is the statute's minimum rather than the whole of what may be
    owed. The three words come from the DWD's own guidance, which also permits the
    logo form — so a reader told the statute fixes the characters might refuse a
    form the publisher expressly allows.
  - **`NOTICE` understated the ODbL duty, and it is the file that republishes
    itself** (Apache-2.0 § 4(d) makes every downstream redistributor carry it). It
    said "address results" where the predicate is which *table* answered — place
    resolution falls through the gazetteer to the OSM tables, so any answer about a
    place may be OSM-derived — and offered one extract where the § 4.6 offer covers
    both addresses and points of interest.

### Fixed

- **Every external program these scripts run is now resolved to an absolute path
  instead of being looked up on `$PATH`** (`scripts/tools.mjs`). `git`, `tar`,
  `npm` and a `mkdir` were spawned by bare name, which means the environment — not
  this repository — decided which program actually ran. That matters more here
  than it would elsewhere: one of these scripts is the leak sweep that decides
  whether a commit may be published, and another is the hygiene gate that reads
  the tarball about to be uploaded to the registry. A gate whose implementation
  the caller can substitute is not a gate. SonarCloud reported seven of the call
  sites as `javascript:S4036` and the project's Security Rating on new code stood
  at B because of them.
  - `git` and `tar` now come from `/usr/bin` or `/bin` only. `/usr/local/bin` and
    `/opt/homebrew/bin` are deliberately not searched: they are writable by the
    logged-in user on a normal developer machine, so admitting them would
    reinstate the substitution this change removes. A tool that is genuinely
    elsewhere makes the scripts refuse and say where they looked, which is a
    better failure than quietly running something else.
  - `npm` is no longer treated as a program at all. It is a JavaScript file, so it
    is run as `<absolute node> <absolute npm-cli.js>`; node's own path is
    `process.execPath`, which nothing can substitute. `mkdir` was replaced by
    `fs.mkdirSync` — no subprocess at all.
  - **Twenty call sites changed, not the seven that were reported.** The other
    thirteen are in the two self-tests, which SonarCloud does not analyse. Leaving
    them would have left the rule true of the code and false of the repository,
    and a rule with a quiet exemption is the one nobody remembers when adding the
    next call. (Counted per file in the finished tree: `check-leaks.mjs` 2,
    `check-tarball.mjs` 4, `npm-pack-json.mjs` 1 — Sonar's seven — then
    `check-leaks.test.mjs` 3 and `check-tarball.test.mjs` 10. The first version of
    this entry said nineteen, because it was counted with a single-line grep that
    cannot see the one call whose program argument sits on its own line. A count
    taken with the wrong instrument, in a release whose own subject is exactly
    that.)

- **And the repair for that duplicated it, which the quality gate caught before
  the merge.** The precondition was *copied* from one self-test into the other —
  eleven lines — and SonarCloud failed the pull request on **3.1% duplication on
  new code** against a 3% limit, over exactly that block. Copying was the wrong
  half of the right idea: the answer was always one implementation used twice.
  It now lives in `scripts/fixture-root.mjs` as `missingFixtureImports()`, and each
  self-test keeps its own refusal wording, because the two name different builders
  and exit by different routes — a difference that is real rather than incidental.
  Re-proved in each: dropping `tools.mjs` from a caller's file list makes that file
  refuse by name, and each names its own builder.

  **Concentrating the guarantee doubled its blast radius, so it got the assertion
  it never had.** One function now stands behind every self-test that uses it, so a
  silent `return []` disarms all of them at once and restores the wrong-reason pass
  that started this thread — a sweep that cannot start, reporting no findings. The
  number of those callers is deliberately not written here or in the module: it grew
  again inside this release, and the sentence that said "both" went stale unnoticed
  in five places while the corrected wording lived in one. On an ordinary run they
  only ever exercise the complete-fixture path, so
  until now the "missing" branch was proved solely by hand-mutating a file list:
  four times by two people, and never again by anything. Two cases cover both
  directions on a temporary directory, and they are mutation-proved — a planted
  `return []` reddens one, and ignoring the directory argument reddens both.

  Worth recording as the shape rather than the incident. A missing precondition was
  fixed by adding one; adding it introduced a duplicate of it; the gate caught the
  duplicate. Three links, and every one of them was found by something other than
  the test suite, which was green at each step. The file count in this entry moved
  from twenty-eight to twenty-nine because of it, then to thirty when this release
  added a source file of its own, and then to **thirty-two** as it added the generator's
  self-test and the module they share. The first two were re-derived from `npm run test:tools` rather than
  incremented by hand. The third was not, and the review round found it stale. The
  fourth was not typed either: it was read out of `npm run test:tools`'s own output
  and the edit refused to write a number the command did not report. That was a
  one-off script in a scratchpad, not something this repository carries — said plainly
  because an earlier draft of this very sentence claimed a committed artefact that
  does not exist. This paragraph has been wrong before, and that was the first time
  it invented an artefact rather than a number.

- **The leak sweep's own self-test had no precondition on the fixture it builds,
  and reported a scope regression instead.** Both self-tests copy a named list of
  files into a throwaway repository, and `tools.mjs` was missing from both lists.
  `check-tarball.test.mjs` refused by name, which is what a precondition is for.
  `check-leaks.test.mjs` had no such check: **measured**, three of its four cases
  failed with messages about scope — "expected a clean exit, got 1", "the run does
  not say which scope it used" — because every invocation died of
  `ERR_MODULE_NOT_FOUND`, and the fourth case *passed*, since a sweep that cannot
  start also cannot report a finding. That is worse than a red suite: it sends the
  next reader after the ruleset instead of after a missing file. It now refuses by
  name, proved by dropping the file again.

- **`npm_execpath` was trusted if it was merely absolute and ended in `.js`** —
  which reversed this change's own thesis for npm. The decider had moved from
  `$PATH` to an environment variable, and the local review demonstrated it by
  pointing the variable at a hand-written file, which the tarball gate would then
  have run as npm. The value must now also be *shaped* like npm's CLI, ending in
  `node_modules/npm/bin/npm-cli.js`. What that does not claim, because a security
  note that overstates its reach is worse than none: anyone who can both set your
  environment and create a file at that path is still obeyed — and anyone able to
  do both can usually substitute node itself. The narrowing is from "any writable
  path" to "a path that looks like a real npm installation": **it stops accidents,
  not an attacker**, and it is not a privilege barrier. An earlier draft said
  "stray, mistaken or opportunistic", which the sentence after it contradicted — an
  opportunistic value costs one `mkdir -p`.

- **`npmCliPath()` refused to find npm on a Homebrew Mac.** Its first draft knew
  only the `../lib/node_modules/…` layout, which is what the GitHub-hosted runner
  and nvm use — so it passed in CI and failed on a developer's machine, where
  Homebrew puts npm under `../libexec/lib/node_modules/…`. Both layouts are tried
  now, each from the given path and again through `realpathSync`, since a node
  reached by a symlink resolves its siblings from the real location. Caught by the
  new self-test on the first run, which is the argument for having written it.

- **The false-positive fix opened a worse false negative, and the second review
  round caught it.** Excluding `RE.exec('git')` by putting a `(?<!\.)` lookbehind
  in front of the whole alternation also excluded every *member-expression* spawn —
  `child_process.execFileSync('git', …)`, `cp.execSync('git status')` — which is a
  shape SonarJS does report and a contributor can write without doing anything
  unusual. So a fix aimed at a shape nothing writes blinded the sweep to a shape
  people do. The lookbehind now applies to the bare name `exec` alone, measured
  over twelve shapes: the all-names form was wrong on four of them, this one on
  none. The one trade it still makes — `obj.exec('git')`, a method named `exec` on
  something that is not a regular expression — is in the limits list, because no
  expression can tell it from `RE.exec('git')` without a parser. Both directions
  are pinned in the preconditions now rather than left incidental, since a review
  round changed this behaviour by accident once already.

  Two smaller things fell out of it. The comment describing the lookbehind said
  `(?!\.)` where the code says `(?<!\.)` — a look*ahead* there would match nothing
  useful, so it was the one comment in the file that would mislead somebody
  "fixing" the code to match it. And the worked examples added to document the
  twelve shapes turned the file red, because an example of a bare call, spelled as
  one, *is* a bare call as far as the sweep is concerned; they carry no quote
  characters now. The sweep catching its own documentation is the least ambiguous
  evidence available that the member-expression form works.

- **Two documents that enumerate the gates had gone stale in the same commit that
  added one.** `CONTRIBUTING.md` said "four more checks exist, and CI runs all
  four" — five now, and the new one was missing from the block a contributor is
  sent to, which also made the next paragraph's "a fifth command" read as a
  contradiction. The pull-request checklist named two gates as "the
  public-repository gates", so a contributor following it would not have run the
  sweep that exists to catch exactly the call they might be adding.

## [1.3.15] - 2026-09-27

The first release with features in it since the bridge got code. Three
capabilities, and the documentation caught up with a service that had quietly
grown past it.

**If you only use `npx -y viafrei`, nothing changes and nothing breaks.** No flag
was removed, no default moved, no exit code changed meaning. The three additions
are opt-in or invisible.

### Added

- **A contributor surface: `CODE_OF_CONDUCT.md`, three issue templates with a
  chooser, and a pull request template.** The Code of Conduct is Contributor
  Covenant 2.1, and a report with no GitHub account goes to the Impressum e-mail
  rather than to the **postal** address printed there — that address is still a
  visible placeholder, and a reporting route has to be one that works. The three
  forms are a bug, an idea, and the one report this service cannot make about
  itself: a tool answered and the answer was useless. Beside them the chooser
  carries the three routes that are not forms — the private security advisory,
  Discussions, and `SOURCES.md` for a data or licence question. None of these
  existed in 1.3.12.
- **`VIAFREI_MCP_HEADER` sets HTTP headers from the environment.** Many MCP
  clients can only give a command an `env` block, never arguments, which left
  those users no way to send a header at all. It takes the same `Name: value`
  syntax as `--header`, refuses the same transport-owned names, and separates
  several headers with a **newline**, which can never appear in a header name or
  value, so nothing you might need to send is unrepresentable - a comma, a
  semicolon and a space all occur inside real header values. A `--header` of the
  same name wins; one of a different name is added alongside. An error names
  `VIAFREI_MCP_HEADER`, not the flag you did not type.
- **`Retry-After` is honoured on the single retry, with a cap.** Both legal forms
  are read - a number of seconds and an HTTP-date - and a value that cannot be
  parsed, or names a moment already past, falls back to the fixed delay instead
  of throwing. **The cap is the per-request timeout**: a server answering
  `Retry-After: 3600` does not make `npx viafrei` sit silently for an hour; the
  retry is abandoned and the ordinary one-line failure, which already names the
  URL and the status, stands. `429` is retried now that the delay it asks for is
  respected - and **only when the header gives a usable delay**. A 429 carrying
  nothing readable is not retried at all, because the only thing left would be the
  fixed delay, and a fixed delay is what makes a rate limit worse. For the same
  reason a *thrown* 429 is still not retryable: there the header is gone. A 503 in
  the same state IS retried, and a test pins the difference so it cannot be
  flattened by accident.
- **A pathless `--url` that gets a 404 is told where the endpoint usually is.**
  `--url http://127.0.0.1:3000` now fails with `... HTTP 404 Not Found - the URL
  has no path; the MCP endpoint is usually /mcp`. **It is a hint and not a
  rewrite**: quietly appending the path would send the request somewhere nobody
  asked for and hide a different mistake later. The hint appears only when the
  path is empty or `/`, never on another status, and a URL that will not parse
  skips the hint rather than making the failure message itself throw.

### Changed

- **The README leads with how to connect, and says why to build on it.** The page
  opened by explaining that you probably do not need this package, which is true
  and was the first thing a developer read. The three transports now come first,
  with the address to use, and a section sets out what the service is actually
  offering: one protocol in place of twenty-one sources from sixteen publishers,
  the licence obligations travelling with each answer, machine-readable failures,
  and answers in the language of the question.
- **The tool count was wrong and is now a capability table.** The page said
  thirteen tools; the server registers **eighteen**. The five geocoding tools had
  shipped on the platform before the previous bridge release was even cut. The
  table groups tools by the question they answer, which is stable, and the page
  still refuses to paste the catalogue itself - a published tarball cannot be
  corrected, so `tools/list` on the running server remains the only source of
  truth.
- **The one completeness claim the new table introduced was measured before it
  shipped.** The Places row says "nationwide, all sixteen Länder", which no tool
  reports and which would rot at a partial import - the same objection that removed
  the two address figures under **Fixed** ("Two address figures nobody could check
  are gone"). It was kept because it was measured
  rather than inferred, and it now carries the date: on 2026-09-27 the service's own
  per-Land verdict - which reads both OSM tables, names any missing Land and exits
  non-zero on one - reported all sixteen imported with every row scoped to its Land,
  and two address lookups in the two Länder least likely to have been staged —
  Mecklenburg-Vorpommern and Saarland, asked in Rostock and Saarbrücken — both
  answered through the public endpoint with `osm` in `_meta.sources`. `SOURCES.md` carries the measurement, and one caveat that nearly
  misled it: a single address that does not resolve says nothing about its Land.
- **The README now says that a slow call may be a retried call.** A `429`, `502`,
  `503` or `504` is tried again **once** after the delay the server asked for, as
  is a connection that failed outright; a `429` with no usable `Retry-After`, and
  any delay longer than the per-request timeout, are not retried at all. The page
  also now says what that timeout does and does not bound, because the first draft
  of the paragraph got it wrong in the direction a user would act on: it is attached
  per HTTP request, so the second attempt gets a fresh one and so does each hop of a
  same-origin redirect, and **no setting here caps the whole call**. Two drafts of
  that one clause were wrong, in the same direction and in the sentence a reader
  would act on: the first said a retried call "can never exceed the timeout you gave
  it", and the correction that replaced it said to halve the timeout for a hard
  ceiling — but two attempts plus a delay that may itself be as long as the timeout
  is three times it, not two, and more again if the endpoint redirects. Both were
  caught in review rather than published, which is the argument for rounds that cost
  nothing, and the second is the sharper lesson: a corrected number is still a
  number, and nothing was reading it. That behaviour shipped earlier and the
  page did not mention it, so a user watching a call take longer than expected had
  nothing to read. Nothing about the behaviour changed in this release.
- **Both examples on the page are now captured output rather than plausible
  output.** The departures block is a real answer from `mcp.viafrei.de` on
  2026-09-27, and the failure line is copied from a run.
- **The badge hosts are admitted to the leak ruleset as their own group, with
  their one cost written down.** A shields.io badge is the only entry on that
  allow-list that causes a request from somebody else's browser, so the ruleset
  now says that, says the admission test, and says it is the reason to refuse the
  next image host rather than to admit it by precedent. The list itself stays
  sorted alphabetically rather than grouped, and the ruleset now says why: one flat
  sorted list is what makes a duplicate, or a near-miss spelling of a host already
  on it, visible at a glance.
- **`numbers.allowed` is back to six entries, and the two rules governing it are
  separated.** A seventh was added during this release to accommodate two bare
  millisecond literals, then removed once both were written `1_000`: an entry that
  covers nothing in the tree is a caption pointing at a value, which is the one
  thing the inverse construction exists to avoid. (The entry is not named here,
  because naming it would put the bare form back in the tree and the sweep would
  be right to say so — it said so about the first draft of this very bullet.) The ruleset now distinguishes **the rule** (an
  entry occurs in the tree and is not an internal value — which `3600` and `9110`,
  both prose in a comment, satisfy) from **the preference** (write a numeric
  separator where one is available, so the literal never reaches the list at all).
  Citing the second as if it were the first is what made the list look arbitrary
  for one review round.
- **Two `allowedHosts` entries covering nothing are gone.** Bare `shields.io` and
  bare `contributor-covenant.org` sat beside `img.shields.io` and
  `www.contributor-covenant.org`, and no URL in the tree uses either; the bare
  spellings occur only in prose about them, and the host extractor reads a
  scheme-prefixed URL and nothing else. That is the same shape as the
  allow-list number this release removed: an entry that permits nothing is a
  permission nobody can audit. The history-residue block is also back to one line
  per entry; reformatting it to five four-line objects changed no meaning and cost
  twenty-five lines of diff in the file a reviewer reads hardest.
- **A re-wrap put a private name into a public file, and the sweep caught it —
  which is also a demonstration of the one limit it declares loudest.** The gate
  reads **one line at a time**, and says so in its own limits list. A paragraph
  of this release's prose was re-flowed, and prose that had passed every earlier
  run matched a live entry the moment the wrapping changed. Nothing was ever
  published: it reached a working tree and no further. What the offending text
  was is deliberately not recorded — `scripts/rules.json` says to record the
  rule, the lengths and the narrowing and never the subject, because a
  description narrows the candidate space for a live entry further than the hash
  alone does, and this file cannot be unpublished. The lesson is the gate's, not
  the prose's — a line-oriented scanner's verdict depends on where the wrapping
  falls, so its PASS is about this wrapping and not about this text, and a
  re-wrap is a change the sweep has to see again.

### Fixed

- **`package-lock.json` still said 1.3.12 while `package.json` said 1.3.15, and
  nothing in this repository would have noticed.** Found in the last pre-push check
  of the release, by reading the two files rather than the diff: seven review rounds
  had confirmed the lockfile was *unchanged*, which is true and is not the same as
  correct. The publish workflow asserts that the TAG and `package.json` agree and
  says so in its own step name; no gate compares the lockfile to either, and the
  lockfile is not in the published tarball, so the only thing that reads it is the
  `npm ci` the release build runs. It is now 1.3.15, regenerated with
  `--package-lock-only` so the change is exactly the two version fields and no
  dependency moved. **The missing gate is deliberately not added here**: it belongs
  in `publish.yml`, and an untested edit to the workflow that publishes, inside the
  commit it publishes from, is the wrong trade a day before the tag — it is filed
  for the next release and rehearsed through the `workflow_dispatch` dry run, beside
  the two other workflow items this release also deferred.
- **SOURCES.md described a service three capabilities smaller than the one that
  is running.** Address lookup, lift and escalator status, and public-transport
  realtime were all documented as not answering on the public service. All three
  answer, and each was re-confirmed by a call whose result named the source. The
  BKG administrative gazetteer was listed as merely licence-read and is in fact
  named by answers from five different tools. Every status in the catalogue was
  re-measured on 2026-09-27 by calling **fifteen of the server's sixteen
  read-only tools** - every one except `find_cheapest_fuel` - once each and
  reading `_meta.sources`. That one exception is **fuel**, which is deliberately not
  re-measured because MTS-K sets a per-station floor and its terms make needless
  querying a risk to the access itself. That row is labelled `not re-measured`
  rather than dressed up as today's measurement.
- **SOURCES.md contradicted itself, and one of the contradictions was a licence
  statement.** The table was re-measured; three paragraphs beneath it were not,
  and they still told a reader that address lookup, facility status and
  public-transport realtime do not answer. The worst of them sat in the ODbL
  obligations section and said a share-alike obligation *"binds nobody using that
  service right now"* - measurably false, on the one page whose job is to state
  obligations, inside a tarball that cannot be corrected after publication. Every
  such paragraph now states today's measurement and says which of the two
  versions a reader saw. The status legend lost the value no row carries any more,
  rather than leaving a status somebody could still be relying on.
- **The README promised rail disruptions "on a line or at a stop".** The server
  declares the opposite in its own tool description and in `viafrei://coverage`:
  it never answers whether a named line, trip or stop is on time. The row now says
  region-wide and says never one line or stop.
- **Two address figures nobody could check are gone.** The Places row quoted a
  count of addresses and POIs that no tool reports and that would rot at the next
  import - the exact argument the paragraph below it makes against pasting a
  catalogue.
- **The departures example names both of its edits.** It said the only edit was
  shortening two URIs; five of the ten departures were dropped as well.
- **The OSM attribution line printed in `SOURCES.md` was not the line the server
  emits.** The code fence said `Geokodierung: …`; no answer has carried that prefix
  since `find_poi` and `find_address` began returning an OSM row **as** the answer
  — a name, a brand, a door — rather than only a coordinate resolved from one. The
  correct line is `OSM-Standortdaten: © OpenStreetMap-Mitwirkende, ODbL 1.0`, and
  1.3.12 carried it nowhere: the page was wrong about the one string it exists to
  publish, inside a tarball that cannot be corrected. A draft of this release then
  printed both spellings at once, which is how it was caught. Every other fenced
  attribution line was swept against the server's register; this was the only
  mismatch.
- **"An answer about a place does not carry the ODbL line" — three words missing,
  and the sentence reverses.** That wording is this release's own: 1.3.12 carried a
  different wrong version of the same sentence (see the bullet below), and this one
  was written while fixing that one and caught in review. The platform's own
  wording is "a result about a
  place **from our own gazetteer**, a station or a motorway is not built from
  OpenStreetMap". Place resolution falls through the gazetteer to OpenStreetMap points of interest and
  then OpenStreetMap addresses, so **every** tool that takes a `place` can return an
  OSM-derived answer: measured on 2026-09-27, a weather warning for
  `Zeiss-Großplanetarium` named `["dwd","osm"]` and carried the line, and one for
  `Allianz Arena` named `["osm"]` alone. Both places on this page now carry the
  qualifier and state the predicate — **which table answered**, not which tool
  was called. Two wrong versions of this sentence have now been caught, and both
  erred towards telling a reader an obligation did not apply to them. The last
  round found the same error in the two places nobody re-reads after fixing a
  paragraph: the **section heading** and its opening sentence still framed the
  obligation as something that applies "if you get an address or a point of
  interest back", so a reader who scans headings could conclude the section was
  not theirs. Heading, lead and both bodies now state the predicate, and the
  back-reference to the section was moved in the same edit as the heading.
- **Twenty-one sources, not nineteen — and the table was missing a row it needs
  to be the register it claims to be.** This release added the station car parks
  row and recorded it in its own bullet below, without correcting the number it
  invalidated; the review
  then found the DELFI disruption feed has a licence row in the server's register
  and no row here. It is in the table now, `read`, at **CC BY-SA 4.0**. Re-counted
  by hand: 21 rows, 16 distinct publisher cells. The README's dare — "count them
  in that table" — is a good one and now survives being taken up.
- **The cleared-but-unused DELFI sentence was wrong in both halves, and it is a
  licence statement.** It said "two more DELFI datasets … both CC BY 4.0 — the
  share-alike is on the realtime feed". There are **three**, and two of them are
  share-alike: the trip updates we serve and the disruption reports we do not.
  Anybody planning for the day the disruption feed appears was being told to plan
  for CC BY.
- **The station car parks row had no attribution line, on a page that promises one
  per source** — a defect this release created and closed. 1.3.12 has no car-parks
  row anywhere, and its "three products" sentence was correct for what it listed;
  adding the row, in the bullet that raised the source count, made that sentence wrong, so the Deutsche Bahn
  section said "three products · CC BY 4.0" over four products and two licences. Both fixed, with the BahnPark attribution
  line written out — `read`, so no answer carries it today, and it is here so
  nobody has to go looking on the day one does.
- **"No tool exposes the police traffic events yet" was a claim about the code,
  and the code says otherwise.** That sentence is also this release's own — 1.3.12
  carries the row at `read` and says nothing about reach. The road analysis already reads that feed, and
  whether a source is NAMED is gated on a live catalogue row, so the row could
  start carrying its attribution line with no release at all. The page now says
  what it measured — `check_road_status` on the A40, A3, A1, A57 and A46 named
  only the motorway interface and the BASt roadworks feed — and says out loud
  that this is a statement about answers and not about reach. The row therefore
  reads `in the service` and not `read`, and the page says not to design around
  it.
- **Two dead intra-document anchors, both created by this release's own
  corrections.** The `no API key` badge — on the npm package page and the
  repository front page — pointed at `#quick-start`, a heading this release
  renamed to "Connect in one line"; and `SOURCES.md`'s back-reference to the
  § 4.6 offer kept the old slug of a heading the previous review round renamed.
  Every intra-document link in the tree was checked; these were the only two, and
  both were ours. A later round found the shape that sweep could not see: an
  issue **form** renders at `/issues/new?template=idea.yml`, so the relative
  `../../blob/main/SOURCES.md` in it resolved one level short of the repository
  and 404ed. It is an absolute URL now, like the one `config.yml` already used
  for the same document.
- **The one place where `SOURCES.md` is now NEWER than the server's register is
  named on the page.** BKG is `live` there on five measured answers, while
  `viafrei://attribution` still flags it as planned — "licence read, data not
  ingested yet". The page's own rule is that the resource wins and the page is
  stale; that rule is right in general and wrong for this row today, so both the
  rule and the row now say so. No bridge release can close it: it is tracked where
  the server is developed, and what a reader of the published page can act on is
  the answer itself - `_meta.sources` and the attribution lines it carries.
- **The charging answer does not count the sites without a status.** The page said
  "a result says how many nearby sites had no status". It marks each one
  `keine Statusdaten` and closes by saying that means unknown and not free —
  measured, asking for Leipzig. What it refuses to do is leave them out or call
  them free, which is the part that matters when you act on the answer.
- **The test for "which answers carry the ODbL line" was the question, and it
  should have been the answer.** `SOURCES.md` said the line is carried "on every
  answer whose input was an address, and on no other answer". `find_poi` asked for
  a name and a city returns `_meta.sources: ["osm"]` and the line — so a reader
  using that sentence to decide whether a share-alike obligation had arisen would
  have concluded it had not. The rule is now stated as the platform states it, and
  the page says to read `_meta.sources` on the answer rather than infer anything
  from the shape of the question.
- **Our own § 4.6 offer was described more narrowly than it is.** It covers **both**
  ODbL databases — addresses and points of interest, one file each under a single
  licence notice — and the page named only the addresses. A recipient who derived
  from POI results is entitled to the POI database.
- **The README promised car parking the public service does not answer.** Asked for
  a `car_park` in Köln, Hamburg and Leipzig on 2026-09-27, every facility returned
  was a lorry park or unclassified, and none carried occupancy. The row now says
  lorry parking and a note says what is missing and why — the same over-claim as
  the rail row, one row up, in the table this release rewrote to stop over-claiming.
- **The count of unconfirmed rows said two and there are three** — in a draft of
  this release. 1.3.12 said **four**, counting a different set under a legend this
  release replaced: under its own legend five rows said a source does not answer
  today, and four was the number of `read` rows, which that legend defined as
  "nothing uses it yet". The police-events row moved into the unconfirmed state
  here, the changelog recorded the move and the count did not follow it. The station car-park source, in the server's register with no row
  on the page at all, now has its `read` row.
- **The Code of Conduct sent a reporter without a GitHub account to a postal
  address that does not exist** — in its first draft, in this release. The document
  is new here (see `### Added`), so no published version ever sent anybody
  anywhere. The Impressum's street and city are still visible placeholders; only
  the e-mail address is real, and that is what the document names. Nothing linked
  to it either; the README's Contributing section does.

## [1.3.12] - 2026-09-23

The bridge's code is unchanged since 0.0.9. This release replaces 1.3.10,
which was published and then withdrawn from npm.

**Why 1.3.12.** npm never lets a version number be used twice, even after an
unpublish, so 1.3.10 cannot come back. This release is numbered 1.3.12, and
1.3.11 is not used by this package. Everything 1.3.10 described below still
applies to this release: the same code, the same README.

**If you pinned 1.3.10,** move the pin to 1.3.12. Anyone who used `npx -y viafrei`
without a version got 0.0.9 while 1.3.10 was withdrawn, and gets 1.3.12 from now
on. Nothing about the connection changes: all three versions relay to the same
endpoint in the same way.

### Changed

- **The version is 1.3.12.** No other change to the published files.

## [1.3.10] - 2026-09-23 [YANKED]

The bridge's code is unchanged since 0.0.9; this release exists so that its
number matches the endpoint it connects to again.

**Why 1.3.10, straight from 0.0.9.** The bridge tracks the platform, and the
hosted endpoint now reports `serverInfo.version` 1.3.10. The platform moved
through 0.1.x and 1.x without the bridge needing to change, so no bridge was
published for those numbers, and none will be: a version is only cut when
there is something to install. The versions in between are not skipped
releases of this package; they never existed here.

### Changed

- **The README says which clients need this package, and which do not.** The
  server now also answers the older HTTP+SSE transport at
  `https://mcp.viafrei.de/sse`, so a client that speaks only HTTP+SSE can connect
  directly. The bridge is for stdio-only clients and nobody else, and the page
  now says so instead of "most clients".

## [0.0.9] - 2026-09-21

The first release with code in it.

`viafrei@0.0.2` on the registry is a three-file placeholder published to reserve
the name; no code was ever shipped under it. npm versions are immutable, so the
first release that ships anything is this one.

**Why 0.0.9 and not 0.1.0.** This package is the client end of a hosted service,
and a version that does not say which service it was built against is a version
you have to look up. So the bridge tracks the platform: 0.0.9 is what the hosted
endpoint runs today. Nothing was ever published as 0.1.0 and no tag was ever cut
for it, so the number is free; the bridge will use it when the platform does.

### Fixed

- **The publish pipeline no longer depends on the calendar.** It installed
  `npm@latest` before publishing, so the version of npm that built and uploaded
  a release was whichever one npm had shipped most recently. npm 12 became
  `latest`, changed `npm pack --json` from an array to an object keyed by
  package name — a deliberate change, announced in npm's own source before it
  landed — and the job broke with no commit here. The npm is pinned now
  (`NPM_VERSION` in the publish workflow), the install is asserted rather than
  assumed, and both shapes are read by one file, `scripts/npm-pack-json.mjs`,
  which every caller goes through: the gate, its self-test, and the workflow
  step that packs the tarball all used to parse that output by hand, three
  copies of an assumption about a format none of them owns. A shape the reader
  does not know is one sentence naming the npm version and pointing at the pin
  — not a `TypeError` with a stack trace of absolute paths in a public log,
  which is what the self-test did, and not the wrong exit code, which the gate
  contract already forbids. The reader's cases are fixtures, so they hold under
  an npm nobody has installed yet.

- **`npx viafrei` started nothing.** The check for "was this file the program,
  or was it imported" compared `process.argv[1]` with `import.meta.url` without
  resolving symlinks. npm installs a `bin` as a symlink and every client starts
  the package through it, so `argv[1]` was the link while Node had already
  resolved the module's own URL to the target: the two never matched, the
  process loaded the file, ran nothing and exited **0 with no output**, which
  reads as a bridge that started and closed rather than as a failure. The entry
  point is now compared both as given and resolved, so it holds under
  `--preserve-symlinks-main` too. Found by installing the packed tarball into an
  empty directory and running the installed command - the whole test suite
  spawned the built file by its real path, which is the one way nobody starts
  it, so 50 passing tests said nothing about the only invocation that exists.
  The regression test spawns through a symlink and fails against the old check.

- **The unreachable-endpoint line advised something that does not exist.** It
  ended "check the URL, or pass `--url` for a different endpoint", which reads
  as though another ViaFrei could be reached at another address. There is one,
  it is hosted, and `--url` is for a proxy in front of it. The line now says to
  check the network connection, and names `--url` only for the proxy case.

### Added

- **The bridge.** `npx viafrei` opens an MCP server on stdio and relays every
  JSON-RPC message to a Streamable-HTTP MCP endpoint - requests, responses,
  notifications and progress, in both directions, unchanged. It is a message
  relay rather than a client/server pair, so a tool added on the server works
  through it the same day without a release here.
- **Configuration.** `--url` / `VIAFREI_MCP_URL` for the endpoint (a proxy in
  front of the service, or the test suite's stub - the server itself is hosted
  and cannot be run yourself), `--header` for a future API key, `--timeout` /
  `VIAFREI_MCP_TIMEOUT_MS`, `--version`, `--help`. No telemetry, no analytics,
  and no file written outside the OS temp directory.
- **Honest failure.** An unreachable or refusing endpoint prints one line naming
  the URL and the status and exits with a code that says which
  (`3` unreachable, `4` the endpoint answered and this cannot continue,
  `5` protocol mismatch, `2` bad usage, `1` anything else) - never a stack
  trace. A protocol mismatch says which version the server speaks; an endpoint
  that answers with something that is not MCP is told apart from one that
  refuses; a session the server has forgotten ends the process instead of being
  warned about for ever; and several failures in a row with nothing succeeding
  in between end it too, so a client never keeps a bridge that cannot relay.
- **Headers stay on the origin you chose.** Redirects are resolved by the bridge
  rather than by `fetch`: same-origin hops are followed with the headers,
  cross-origin redirects are refused with one line naming both ends. `fetch`
  drops `Authorization` across origins and nothing else, so an API key sent as
  `X-Api-Key` would otherwise have travelled wherever the server pointed.
- **Offline test suite.** Every test runs against a stub MCP server the test
  starts itself; nothing contacts the public endpoint or any provider.
- **A publish-hygiene gate that runs in CI**, against the built tarball rather
  than the source tree - five checks: the tarball is the package and only the
  package; no embedded sources; no platform content; **no lifecycle script in
  the published manifest** (npm runs those by itself on every machine that
  installs the package - ours included, so there is no `prepack` here); and
  **every dependency judged by what it resolves to**, not by its name, because a
  git URL under an innocent name is still a git URL. The scan decodes base64,
  hex, percent-encoding, JavaScript escapes and concatenated string literals,
  and prints what it still cannot see on every run - computed from the
  thresholds the decoders actually use, so it cannot claim a coverage the code
  does not have. Its self-test builds one poisoned tarball per rule the gate
  reads - every lifecycle script, every forbidden file name, every required
  file, every pattern, every number, every encoding at every alignment - plus
  one mutated ruleset per refusal the rules can produce, run against BOTH legs
  with a clean control each. It asserts that every case it planned actually ran,
  and refuses when a rule list it derives cases from is empty.
- **A repository leak sweep** over the working tree and the history, with **no
  file skipped**, which refuses (exit 2) rather than passing when there is
  nothing to read: no tracked files, no commits, no blobs, an empty ruleset, or
  a rule whose window can no longer match what it is for. The names it looks for
  are salted hashes rather than text, so the rules file carries no secret and
  needs no exemption - the previous arrangement published the list it was
  protecting and then skipped the file it was in. A name is looked for across
  every separator, at camel-case boundaries, inside an unbroken run of letters
  and digits, and in the file path as well as in the contents. Findings print a
  hash prefix, a length and a location, never the value - a host, a dependency
  spec and a path included, and in the findings themselves rather than only in
  the listing above them: every location a finding carries is built in one
  place, so there is no second printing site to remember. The self-test asserts
  the absence as well as the presence - a case that catches what it was given
  and prints it while doing so fails.
- **Two rules now govern what may go on the private-name list, and they are in
  `scripts/rules.json` next to the list rather than in a review thread.** They
  fail in opposite directions. An entry must not be a substring of text this
  repository legitimately prints, because such an entry can never be satisfied
  and the only ways out are deleting it or weakening the scanner. And nothing
  whose harm *is* the confirmation of a guess may ever be added - a credential,
  a key or token, a password, a session, subscription or contract identifier, a
  certificate serial, a hostname that grants access, personal data - because
  the list is public and it answers questions. A table name confirmed is a fact
  about a schema a stranger cannot reach; an identifier confirmed *is* the
  identifier. Nothing on the list is from that class, checked rather than
  assumed.
- **What the hashes do is now a measured number rather than an impression.**
  A wordlist built from the platform's own files recovers **all** of them; a
  wordlist of ordinary English and technical vocabulary recovers **none** over
  236,132 candidates. The file used to say "most of them", which understated
  the property the arrangement depends on. The hashing is a lint aid, not a
  store, and that sentence is now at the two places where somebody is told how
  to add an entry, rather than four paragraphs away in the rationale.
- **Two entries changed under the first of those rules**: one removed (8
  characters) and one replaced (7 characters out, 10 in), with the rule, the
  lengths and the declared narrowing recorded and nothing else. A name of
  several segments is stored **glued** from now on: the scanner offers every
  window both glued and underscore-joined, so the glued form is found in all
  ten placements measured - including inside a run of letters with no boundary
  in it, the shape a name takes in a minified bundle - while the
  underscore-joined form is found in nine. `blindSpots()` said "with none at
  all" while the entry was stored the other way, and a check that overstates
  its own coverage is worse than one that understates it; it now states the
  condition it actually depends on.
- **The worked example for that spelling rule can now be reproduced.** The pair
  it used was shorter than `minTokenLength`, so a reader who tried it literally
  matched nothing and concluded the rule was broken - and it is printed on every
  run, in four places. Both spellings of the replacement are inside the declared
  window. `_tokenLength` now says what those two numbers are: **the scanner's
  bounds, not a description of the entries, and not to be adjusted to fit them.**
  The decoders size themselves from the lower bound, so trimming the range to
  match whatever is on the list would stop shorter encoded forms from being
  looked at *and* sharpen a published range, in one edit that would feel like
  housekeeping. An entry outside the window means widening the window.
- **Earlier wordings of those notes, in this file and in `scripts/rules.json`,
  said what the changed entries were *about*.** Together those descriptions
  narrowed the guess for a live entry further than the hashes do, which is the
  caption failure the numbers list refuses on the facing page. The wording is
  corrected going forward and no more than that is claimed: the earlier text is
  in this repository's history and in the pull request that carried it, and
  editing a published file does not unpublish it - the same reasoning
  `CONTRIBUTING.md` gives for not squash-merging. The rule from here on is to
  record the rule, the lengths and the narrowing, and never the subject.
- **Two more module-scope ruleset loads are guarded.** The gate's self-test and
  the rule printer both died with an uncaught exception on a malformed or
  missing `rules.json` - the self-test with exit 1 where its own header defines
  2. Each leg loads the file for itself, so one guard cannot cover another.
- **The publish gate cannot die of its own ruleset any more.** Loading
  `rules.json` ran outside every guard, so an unreadable or malformed file
  killed the gate with an uncaught exception - exit 1, the code that means
  *findings*, and a stack trace carrying absolute paths - for a condition its
  own contract defines as exit 2. It now refuses like the sweep does, and a
  ruleset file that is not JSON is a case in the self-test on all three legs.
- **The tarball that is checked is the tarball that is published.** The publish
  workflow packed once for the gate and again for `npm publish`; it now packs
  once and hands that exact file to both.
- **The endpoint check in CI fails when it reads nothing.** It grepped `test/`
  and passed on no hits, so an empty or renamed directory reported success; it
  now asserts that the one legitimate occurrence is there before judging it.
- **[SOURCES.md](SOURCES.md) - where every answer comes from**, and it ships in
  the tarball beside NOTICE rather than living only on the web page. One entry
  per source: who publishes it, what it covers, the publisher's own rhythm, the
  licence with the operative sentence quoted and the date it was read, and the
  **exact attribution line** a recipient has to reproduce. Two obligations that
  bind the *reader* are stated before the catalogue rather than linked from it:
  MTS-K fuel prices are consumer information only and may not be redistributed
  in any form, aggregates included, and DELFI public-transport realtime is
  CC BY-SA 4.0, so anything derived from it stays share-alike. The page says
  which sources do **not** answer today - fuel coverage is a watch list and not
  the country, station lift and escalator status is not available on the public
  service yet - and it names the three cases where a publisher's terms are
  unknown or unreadable instead of rounding them up to "open data".
- **The leak sweep now distinguishes a data provider from the platform, in
  writing.** It did not before, and the distinction was carried by the
  private-name list rather than by a rule: the sweep refused the page above,
  in eleven places in it and one in the rules file itself. **Two entries were
  removed under the first list rule** (10 and 12 characters), and **the two had
  different reasons**, which is worth separating because the stronger one does
  not cover both. The 12-character spelling is **compelled**: a licence
  requires that source to be named by a link, and the link's host contains it.
  The 10-character one is not compelled by any licence - the attribution
  conditions require the creator, the notices and a supplied URI, and none of
  them requires naming an intermediary - it is simply a spelling **our own
  server already broadcasts** in the attribution line it hands to every user
  who receives such an answer, so a page that quotes that line cannot avoid it
  and the rule could be satisfied only by never writing the page. The
  alternative was real and was not taken: the server's own line could have been
  narrowed so it never named the intermediary. It was not, because that line is
  the server's to decide rather than a lint rule's, and because naming the route
  data reached us by is provenance a reader checking a claim uses. That is a
  product decision, and it is recorded as one rather than as law. Rule 2 was
  applied to both before they went - neither is a credential, an identifier or a
  host that grants access. What replaces them is a boundary between a **name**
  and a **route**: a publisher or an intermediary may be named wherever the
  server's own public attribution names it, while a fetch endpoint, an API path,
  a per-offer deep link or a subscription identifier may not appear at all -
  which is why the access point is named in words and its host is on no
  allow-list. The host allow-list gains a second group on the same test: the
  page that publishes a source's terms, the licence text it invokes, or a URL a
  licence compels us to print, and nothing that merely looks relevant.
- **Merged with a merge commit, never a squash**, and
  [CONTRIBUTING.md](CONTRIBUTING.md) says why at length: the history sweep's
  accepted residue is keyed by blob, those blobs live only in intermediate
  commits, and a squash makes them unreachable from `main` - which would turn
  the check red on `main` for everybody, for something no contributor did.

[2.7.10]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.7.10
[2.7.9]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.7.9
[2.7.8]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.7.8
[2.7.7]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.7.7
[2.7.6]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.7.6
[2.7.5]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.7.5
[2.7.4]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.7.4
[2.7.3]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.7.3
[2.7.2]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.7.2
[2.7.1]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.7.1
[2.7.0]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.7.0
[2.6.40]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.6.40
[2.6.37]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.6.37
[2.6.23]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.6.23
[2.6.18]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.6.18
[2.6.17]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.6.17
[2.6.16]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.6.16
[2.6.15]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.6.15
[2.6.14]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.6.14
[2.6.12]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.6.12
[2.6.9]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.6.9
[2.6.8]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.6.8
[2.5.28]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.5.28
[2.5.25]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.5.25
[2.5.22]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.5.22
[2.5.21]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.5.21
[2.5.20]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.5.20
[2.5.8]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.5.8
[2.5.7]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.5.7
[2.5.6]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.5.6
[2.5.5]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.5.5
[2.5.3]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.5.3
[2.5.1]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.5.1
[2.5.0]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.5.0
[2.4.9]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.4.9
[2.4.8]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.4.8
[2.4.7]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.4.7
[2.4.6]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.4.6
[2.4.4]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.4.4
[2.4.3]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.4.3
[2.4.0]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.4.0
[2.3.23]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.3.23
[2.3.20]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.3.20
[2.3.19]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.3.19
[2.3.18]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.3.18
[2.3.13]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.3.13
[2.3.12]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.3.12
[2.3.7]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.3.7
[2.3.5]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.3.5
[2.3.3]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.3.3
[2.3.2]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.3.2
[2.2.14]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.2.14
[2.2.6]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.2.6
[2.2.3]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.2.3
[2.2.2]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.2.2
[2.2.1]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.2.1
[2.2.0]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.2.0
[2.1.25]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.1.25
[2.1.22]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.1.22
[2.1.21]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.1.21
[2.1.20]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.1.20
[2.1.18]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.1.18
[2.1.17]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.1.17
[2.1.16]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.1.16
[2.1.14]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.1.14
[2.1.12]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.1.12
[2.1.10]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.1.10
[2.1.9]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.1.9
[2.1.8]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.1.8
[2.1.5]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.1.5
[2.1.1]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.1.1
[2.0.10]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.0.10
[2.0.9]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v2.0.9
[1.9.17]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.9.17
[1.9.13]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.9.13
[1.9.9]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.9.9
[1.9.8]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.9.8
[1.9.7]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.9.7
[1.9.6]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.9.6
[1.9.5]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.9.5
[1.9.3]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.9.3
[1.8.30]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.8.30
[1.8.29]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.8.29
[1.8.18]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.8.18
[1.8.0]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.8.0
[1.7.5]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.7.5
[1.7.4]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.7.4
[1.7.3]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.7.3
[1.7.0]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.7.0
[1.6.2]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.6.2
[1.5.10]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.5.10
[1.5.7]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.5.7
[1.5.6]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.5.6
[1.5.5]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.5.5
[1.5.4]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.5.4
[1.4.9]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.4.9
[1.3.22]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.3.22
[1.3.16]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.3.16
[1.3.15]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.3.15
[1.3.12]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.3.12
[1.3.10]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v1.3.10
[0.0.9]: https://github.com/mavrovde/viafrei-mcp/releases/tag/v0.0.9

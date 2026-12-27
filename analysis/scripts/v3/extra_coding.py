"""Extra coding made on 25 December 2026 by an AI assistant (Claude), one pass.
MAINT and GAIN were then checked by the authors on 25 and 26 December 2026: the 26 studies that talk about maintenance, 12 that looked silent, and 17 comparisons. EXPERTS and SCALE were not checked by a second person.
On 26 December 2026, after 127 cells of the sheet were corrected, EXPERTS and SCALE of 173 to 200 were updated, 175 left GAIN, 42 left VERIFY, and after 62 more cells, 10 and 202 left EXPERTS and 41 entered it, and 79 left CONSENT.
It is kept apart from the Excel sheet, which the author team keeps.

MAINT   does the paper talk about looking after the system once it is in use? Read in the full text (reference list removed) after two keyword searches.
        2 = builds, measures or specifies a part of it, 1 = names the need, not listed = silent.
        parts: W watch performance or drift, K update knowledge or guidelines, S update model or software, V version and change control, I handle incidents, R retire the system
GAIN    what the Key Findings column says about the comparison with a non-agentic system (counted only where the sheet says that there is one)
        W agent better, M mixed, equal or small, L agent fails or is worse, U the finding does not say
EXPERTS number of experts who judged the system (column Number of SMEs), None = not reported or not clear
SCALE   size of the main evaluation (column Number of Cases): P patients, cases or records, Q questions or tasks, U people who used it, R simulated runs, I images or signals
"""
MAINT = {29: (2, "K", "Scans the literature every week and redoes affected recommendations"), 79: (1, "WI", "Layer for incident response and monitoring after deployment"),
         153: (2, "WV", "Version control over models, retrievers and knowledge sources"), 203: (1, "WSV", "Agent reruns model optimisation when monitoring detects a shift, new model needs revalidation"),
         207: (2, "W", "Tests an automatic judge for quality surveillance and drift"), 202: (1, "WSVR", "Requires continuous monitoring and a change control plan"), 76: (2, "W", "Measures whether answers stay consistent over time"),
         15: (1, "S", "Fine-tuning named as future work"), 16: (1, "K", "Experience databases grow with use"), 69: (1, "S", "Depends on continual fine-tuning as new datasets appear"),
         2: (1, "S", "Regular update protocols"), 7: (1, "S", "User is responsible for maintenance and patching"), 21: (1, "S", "Domain agents can be refined one by one"), 25: (1, "WS", "Continuous monitoring and retraining"),
         30: (1, "K", "Recommendations must follow current guidelines"), 35: (1, "W", "Scores products on post-market surveillance"), 50: (1, "WKS", "Controlled updating and post-market monitoring"), 51: (1, "V", "Vendor updates and deprecation of the model"),
         52: (1, "K", "Old memories may crowd out new guidance"), 72: (1, "K", "Add new research and guidelines automatically"), 75: (1, "W", "Continuous monitoring in a governance plan"), 80: (1, "V", "Results can change with later model versions"),
         113: (1, "K", "Automatic knowledge updates as future work"), 147: (1, "KS", "Hard-coded design was hard to maintain, continuous learning planned"), 148: (1, "W", "Data drift named as a demand"), 154: (2, "S", "Custom integrations need much maintenance"),
         158: (1, "W", "Periodic audit of interaction logs planned"), 179: (2, "K", "Learning from the latest clinical research"), 199: (1, "V", "Governance of software changes over the life cycle")}
GAIN = dict(W=[3, 4, 5, 8, 9, 10, 11, 71, 107, 196, 197, 18, 19, 20, 21, 22, 23, 25, 26, 29, 36, 41, 43, 44, 46, 50, 51, 52, 53, 54, 55, 56, 58, 60, 63, 64, 78, 81, 82, 84, 86, 87, 90, 95, 97, 106, 108, 109, 113, 115, 118, 119, 125, 127, 128, 136, 138, 139, 141, 142,
               148, 149, 151, 152, 153, 155, 161, 169, 170, 173, 176, 177, 178, 179, 180, 191, 193, 194, 195, 198, 203, 205, 206], M=[158, 16, 34, 61, 62, 75, 79, 116, 117, 192, 199, 200, 201], L=[204])
EXPERTS = {29: 4, 30: 7, 34: 1, 35: 2, 36: 15, 37: 3, 39: 3, 40: 6, 41: 3, 42: 3, 43: 4, 51: 11, 52: 12, 54: 3, 57: 3, 58: 113, 59: 25, 63: 3, 67: 1, 76: 3, 78: 5, 80: 8, 81: 16, 82: 1, 83: 4, 84: 3, 106: 12, 108: 3, 115: 5, 116: 3, 143: 9, 151: 33, 158: 10,
           166: 2, 173: 8, 174: 2, 175: 5, 177: 9, 178: 1, 179: 20, 187: 4, 190: 2, 192: 2, 193: 30, 195: 3, 196: 3, 198: 6, 199: 8, 200: 10, 206: 19, 207: 5}
SCALE = {1: ("U", 35), 2: ("R", 50), 3: ("Q", 600), 4: ("P", 150), 5: ("I", 2764), 7: ("Q", 120), 8: ("P", 200), 9: ("Q", 25), 10: ("Q", 14256), 11: ("Q", 150), 12: ("Q", 1273), 15: ("P", 1), 17: ("R", 1700), 18: ("Q", 300), 19: ("Q", 40), 20: ("Q", 343),
         23: ("Q", 1273), 24: ("Q", 800), 26: ("P", 2082), 29: ("Q", 17), 30: ("U", 27), 31: ("P", 14), 33: ("P", 1000), 34: ("P", 200), 35: ("Q", 8), 36: ("P", 6401), 37: ("P", 50), 39: ("P", 1), 40: ("P", 3298), 42: ("U", 15), 44: ("P", 4627), 45: ("P", 743),
         49: ("R", 39200), 50: ("P", 1658), 51: ("R", 1350), 52: ("Q", 500), 53: ("P", 1122), 54: ("P", 302), 55: ("Q", 753375), 56: ("P", 10520), 57: ("P", 1344), 58: ("Q", 15530), 59: ("U", 29), 61: ("P", 250), 62: ("Q", 1676), 63: ("Q", 26018), 64: ("P", 181),
         67: ("Q", 205), 68: ("P", 100), 71: ("P", 231), 74: ("Q", 950), 75: ("P", 120), 76: ("Q", 50), 77: ("P", 50), 78: ("P", 79), 79: ("P", 12369), 80: ("Q", 1200), 81: ("U", 16), 83: ("U", 62), 86: ("P", 298), 87: ("P", 40), 90: ("P", 50), 91: ("R", 4000), 95: ("P", 5000),
         97: ("Q", 200), 101: ("Q", 30), 115: ("P", 524), 116: ("U", 20), 117: ("U", 54), 118: ("P", 1729), 119: ("Q", 2700), 125: ("P", 4372), 126: ("P", 4173), 127: ("Q", 305), 128: ("Q", 800), 136: ("Q", 1480), 139: ("P", 335), 140: ("Q", 54), 141: ("Q", 150),
         142: ("P", 214), 143: ("U", 9), 147: ("Q", 20), 148: ("P", 34000), 151: ("P", 700), 152: ("P", 700), 155: ("I", 900), 158: ("Q", 75), 159: ("Q", 451), 161: ("P", 1500), 166: ("P", 461), 167: ("P", 1), 168: ("P", 107), 170: ("Q", 25), 173: ("U", 40), 174: ("U", 20),
         175: ("U", 28), 176: ("U", 147), 177: ("U", 10), 178: ("U", 10), 179: ("U", 32), 180: ("U", 66), 181: ("U", 8), 187: ("U", 13), 190: ("Q", 14), 192: ("P", 1600), 193: ("Q", 100), 194: ("P", 92211), 196: ("R", 1206), 197: ("P", 5400), 198: ("P", 4421), 199: ("P", 2400), 200: ("P", 574), 201: ("P", 204),
         202: ("R", 600), 203: ("I", 5442), 204: ("P", 500), 205: ("P", 11373), 206: ("P", 47591), 207: ("P", 84)}
# Read one by one by the AI assistant on 26 December 2026 from the notes and the full texts, after a word search had given wrong hits (for example a cross-validation, a hidden grader or an agent that audits data)
# VERIFY a distinct step, agent or module checks the output, the evidence or the action before it goes on. AUDIT the system keeps a log or trace from which its decisions can be followed. CONSENT the system itself checks the consent of the patient
VERIFY = {2, 3, 7, 8, 9, 10, 12, 16, 23, 24, 31, 36, 40, 50, 52, 54, 55, 56, 58, 59, 61, 62, 75, 76, 77, 79, 82, 86, 97, 101, 108, 113, 118, 141, 151, 152, 167, 195, 200, 202, 206, 207}
AUDIT = {8, 11, 25, 48, 51, 52, 63, 71, 79, 87, 151, 158, 159, 202, 203}
CONSENT = {151}

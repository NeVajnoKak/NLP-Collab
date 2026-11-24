import os, tempfile, unittest, json
from pathlib import Path
import sync
class ImportTest(unittest.TestCase):
    def test_cedb(self):
        with tempfile.TemporaryDirectory() as td:
            old=sync.D; sync.D=Path(td)
            try:
                p=Path(td)/'test.csv'; p.write_text('slug,event_date,description,country_iso3,organization,event_type,actor,source_url\na,01-02-2024,TEST only,USA,Example,Mixed,unknown,https://example.com\na,01-02-2024,TEST only,CAN,Example,Mixed,unknown,https://example.com\nb,02-03-2024,TEST unmapped,,Example,Mixed,,\n'); n,_=sync.normalize(p,'cedb'); rows=json.loads((sync.D/'cedb.json').read_text()); self.assertEqual(n,2); self.assertEqual(rows[0]['countries'],['CAN','USA']); self.assertEqual(rows[0]['date'],'2024-02-01'); self.assertEqual(rows[1]['countries'],[])
            finally: sync.D=old
    def test_eurepoc(self):
        with tempfile.TemporaryDirectory() as td:
            old=sync.D; sync.D=Path(td)
            try:
                p=Path(td)/'test.csv'; p.write_text('incident_id,start_date,description,receiver_country,name,incident_type\n1,12.05.2020,TEST,"United States;Germany",Example,Disruption\n'); n,_=sync.normalize(p,'eurepoc'); rows=json.loads((sync.D/'eurepoc.json').read_text()); self.assertEqual(n,1);self.assertEqual(rows[0]['countries'],['USA','DEU'])
            finally: sync.D=old
if __name__=='__main__':unittest.main()

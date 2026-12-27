from pathlib import Path
import pandas as pd
import numpy as np
from scipy.stats import spearmanr,fisher_exact
root=Path(__file__).parent/'results'
a=pd.read_csv(root/'study_table.csv')
g=pd.read_csv(root/'weakness_long.csv')
assert len(a)==a.sno.nunique()==147 and 144 not in a.sno.values
assert len(g)==147*8 and set(a.sno)==set(g.sno)
assert len(pd.read_csv(root/'excluded_records.csv'))==59
p=g[g.applies & g.present]
ct=pd.crosstab(p.notes,p.text)
print("Matches, notes by full-text windows",ct,sep='\n')
assert ct.values.tolist()==[[273,163],[23,99]]
print("Unmatched", (~p.notes).sum(),(~p.text).sum(),len(p))
r=spearmanr(a.capability,a.assurance).statistic
print("Rank correlation",r)
assert round(r,2)==.12
print("Timing by setting",pd.crosstab(a.prosp,a.real),sep='\n')
assert a.loc[(a.pilot==1)&(a.prosp!=1),"sno"].tolist()==[176]  # one pilot analyzed logs of a running service
print("Acting without escalation",len(a[(a.acts==1)&(a.esc==0)]))
print("Clinical acting with prospective data",a.loc[a.risk==4,'prosp'].agg(['sum','size']))
print("Four criteria",a.loc[a.real+a.sme+a.esc+a.reg==4,'sno'].tolist())
b=a[a.arch.isin(['Multi','Single'])]
assert b.cluster.nunique()==110
pv=[]
for y in ['real','sme','prosp']:
 t=b.groupby('arch')[y].agg(['sum','size'])
 print(y,t,sep='\n')
 pv.append(fisher_exact(np.c_[t['sum'],t['size']-t['sum']]).pvalue)
order=np.argsort(pv)
print("Holm p-values",np.maximum.accumulate(np.sort(pv)*[3,2,1])[np.argsort(order)])
print("Specifications",len(pd.read_csv(root/'spec_curve.csv')))

cap=['plan','mem','refl','api','ext','acts','ismulti']
ass=['real','sme','prosp','esc','reg','nonag','code']
for items,key in [(cap,'capability'),(ass,'assurance')]:
 assert np.allclose(a[items].fillna(0).sum(axis=1),a[key])
pairs=sorted((spearmanr(a.capability-a[i].fillna(0),a.assurance-a[j].fillna(0)).statistic,i,j) for i in cap for j in ass)
print('Omissions, min / median / max',pairs[0],pairs[24],pairs[-1])
assert np.allclose([pairs[i][0] for i in [0,24,48]],[-.0423234804978439,.13075708063359953,.20699787441542844])
# Exploratory cross-tabulations reported in Sections 7 and 8
acting=a[a.acts.eq(1)]
cross=pd.crosstab(acting.esc,acting.prosp)
print('Referral by prospective data',cross)
assert cross.values.tolist()==[[23,1],[20,1]]
assert acting.loc[acting.prosp.eq(1)&acting.esc.eq(1),'sno'].tolist()==[83]
assert acting.loc[acting.prosp.eq(1)&acting.esc.eq(0),'sno'].tolist()==[180]
print(a[a.arch.isin(['Multi','Single'])].groupby(['use','arch']).prosp.agg(['size','sum']))
assert len(a[a.real.eq(1)&a.public.eq(1)&a.design.eq('Retrospective')])==63
# Main shares and the check without the study by members of the author team
assert np.isclose(100*a[['mem','plan','api']].fillna(0).mean(axis=1).mean(),71,atol=.5) and np.isclose(100*a[['real','sme','prosp']].fillna(0).mean(axis=1).mean(),40,atol=.5)
b=a[a.sno.ne(8)]
assert round(spearmanr(b.capability,b.assurance).statistic,2)==.12 and [int(b[b.arch.eq(k)].prosp.sum()) for k in ['Multi','Single']]==[5,10] and b.arch.eq('Multi').sum()==89
# Exploratory check in Section 8.1: abilities that Definition 1 does not ask for (memory, reflection) against testing
from itertools import combinations
f=a[['mem','refl','real','sme','prosp','pilot','nonag','agentic']].fillna(0)
two=f[['mem','refl']].mean(axis=1)
sets=[f[list(c)].mean(axis=1).mean() for c in combinations(['real','sme','prosp','pilot','nonag','agentic'],3)]
ix=[np.flatnonzero(a.cluster.values==c) for c in a.cluster.unique()]
rng=np.random.default_rng(20261227)
boot=[two.values[np.concatenate([ix[j] for j in rng.integers(0,len(ix),len(ix))])].mean() for _ in range(5000)]
print('Memory and reflection',two.mean(),np.percentile(boot,[2.5,97.5]),'forms of testing',len(sets),min(sets),max(sets))
assert round(100*two.mean())==61 and len(sets)==20 and round(100*min(sets))==21 and round(100*max(sets))==58 and max(sets)<two.mean()
assert [round(100*x) for x in np.percentile(boot,[2.5,97.5])]==[54,67]

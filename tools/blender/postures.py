"""Pose library in anatomical axes. Angles are local changes of orientation
about the figure's rest axes, in degrees. The floor, garment, head and hand
targets are fitted to the player's proportions after retargeting.
"""

STANCE=('idle','salute','cover','hip','sit','skirt','peace','relaxed','runway')
# 12 second overlapping shifts in weight, inhale, gaze, finger tension.
# The extra keys before and after the loop preserve the tangent at the seam.
OFFSETS=[
 (-36,-.62,-.39,.53,-.34), (0,-.19,-.73,.12,.16),
 (22,.09,-.13,-.19,.62), (43,.31,.84,-.16,.43),
 (58,.38,1.,.16,.13), (80,.28,.39,.22,-.06),
 (102,-.01,-.61,-.33,.1), (119,-.48,-.83,-.61,.07),
 (141,-.81,-.18,-.24,-.44), (159,-.94,.66,.1,-.61),
 (181,-.86,.79,.04,-.52), (197,-.41,.16,.65,-.18),
 (211,-.26,-.43,.44,-.38), (226,-.33,-.67,.48,-.68),
 (240,-.64,-.17,.98,-.51), (252,-.62,.55,.89,-.34),
 (268,-.42,.15,.51,.03), (288,-.19,-.73,.12,.16),
 (310,.09,-.13,-.19,.62)]

def score(male,pose,shift,breath,look,flex):
    """Hold the supporting leg. Let the sternum, forearm, wrist and
    fingertips settle at different rates. No support point is stretched."""
    m=male
    sitting=pose in ('sit','skirt')
    active=pose not in ('hip','sit','skirt')
    lean=shift*(1. if pose=='idle' else .32 if active else .0)
    wind=breath*(1. if active else .0)
    q={
     'Spine':(-1.8 if m else -1.3,(-3.3 if m else 4.1)+lean*1.18,(1.74 if m else -3.18)+.89*lean),
     'Spine1':(-1.14+.46*wind,-.72*lean,-.51*lean),
     'Spine2':(-.22*wind,.26*lean,.08*lean),
     'Neck':(2.16-.32*wind,-.24*lean,.17*wind),
     'Head':(1.65+.68*look+.19*wind,(6.8 if m else -7.6)+1.43*look-.21*lean,(-4.64 if m else 5.97)+.61*lean)
    }
    for side,s in [('Left',1),('Right',-1)]:
        r=s<0
        flow=(flex*.65+shift*.35) if active else 0.
        relax=(.83 if m else 1.08)*flow
        q[side+'Shoulder']=(-2.1-.64*lean,.56*lean,-s*((5.87 if m else 6.06)-.38*lean-.27*wind))
        q[side+'Arm']=((17.29 if r else 13.68)+s*1.56*lean,-s*(11.37-.75*flow),-s*((28.9 if m else 24.96 if r else 23.37)+.53*relax))
        q[side+'ForeArm']=((7.28 if r else 11.55)+.74*wind-.77*flow,-s*2.48,-s*(1.89 if m else .38))
        q[side+'Hand']=(1.32+1.48*relax,s*(17.94+1.09*flow),s*(4.42+.45*lean))
        q[side+'UpLeg']=(3.67 if r else -6.44,s*4.36,-s*(3.4 if m else 6.67 if r else 4.85))
        q[side+'Leg']=(1.04 if r else 9.31,0.,0.)
        q[side+'Foot']=(-3.85 if r else -2.14,s*5.13,s*3.93)
        q[side+'ToeBase']=(0,0,0)
        for j in range(3):
            q[side+'HandThumb'+str(j+1)]=((.62+flow*.45)*(j+1),s*(1.74-j*.23),s*(1.86-j))
        for i,finger in enumerate(('Index','Middle','Ring','Pinky')):
            for j in range(3):
                curl=(3.11,6.84,5.19)[j]+i*1.26+flow*(.68+.21*i+.15*j)
                q[side+'Hand'+finger+str(j+1)]=((4.47,5.03,3.96)[j]+i*.73+.73*relax,
                    s*(1.37-i*.78) if not j else 0.,-s*curl)
    if sitting:
        skirt=pose=='skirt'
        q.update(Spine=(-13 if skirt else -12,-5,8 if skirt else 3),
                 Spine1=(4,0,2 if skirt else -1),Head=((-2 if skirt else 0)+look,32 if skirt else 13,3.6))
        # Approximate the IK chains in the rig preview. Knees, wrist and
        # feet are analytically solved in the game using dressed dimensions.
        for s,side in [(-1,'Right'),(1,'Left')]:
            high=(not skirt) and s==1
            q[side+'UpLeg']=(-107 if skirt else -125 if high else -88,s*4,1.)
            q[side+'Leg']=(43 if skirt else 82 if high else 6,0,0)
            q[side+'Foot']=(50 if skirt else 31 if high else 3,0,0)
        q.update(RightArm=(28,6,23),RightForeArm=(15,4,7),LeftArm=(-23,-6,-17),LeftForeArm=(-29,-14,12))
    elif pose=='runway':
        q.update(Spine=(-4.53,-8.12,2.58),Spine1=(-1.6+.21*wind,-9.1,1.4),
          Neck=(2.13,-12.16,-.3),Head=(2.19+.63*look,-27.99+look,-7.54),
          RightUpLeg=(-11.68,-3.2,6.6),RightLeg=(14.94,0,0),RightHand=(-15,-18,15))
    elif pose=='hip':
        q.update(Spine=(-4,-10,6),Head=(3+.82*look,-15.82,-8.5),
                 RightUpLeg=(5.8,-13,9.3),LeftArm=(12,6,23),LeftForeArm=(-15,-2,-51))
    elif pose=='cover':
        q.update(Spine=(-3.78,8.32,2.74),Head=(3.54+.68*look,29.56+look,-5.61),
                 LeftUpLeg=(-9.16,16.88,2.13),LeftLeg=(15.67,0,0))
    elif pose in ('peace','salute'):
        peace=pose=='peace'
        q.update(Head=((2.58 if peace else 1.12)+.8*look,-8.88-.61*lean,8.31 if peace else 4.53),
                 RightArm=(8,-22,-32),RightForeArm=(-33,55,-67))
    elif pose=='relaxed':
        q.update(Spine=(-2.52,5.54,-2.89),Spine1=(.78+.28*wind,4.34,-1.95),
            Head=(2.11+.75*look,8.17+look,4.22),LeftUpLeg=(-12.52,8.73,-2.82),
            LeftLeg=(18.96,0,0),RightUpLeg=(3.19,-6.11,5.22),RightArm=(8.29+flow,14,25.58 if m else 22.45))
    return q

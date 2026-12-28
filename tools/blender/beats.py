"""Action controller keys. Time in percent of a take, lengths in millimetres,
head angles in degrees. The IK solve works in character coordinates, so a
turned desktop pet still gestures toward the same side of its own face.
"""
CHANNELS=('pitch','yaw','roll','smile','dimple','brow','wink','blink','gazeX','gazeY',
          'arm','hand','wrist','up','reach','flick','curl','turn','shoulder','arc')
HAND=('wave','peace','heart','thanks','offer','tip')
DURATIONS={'wave':2.48,'nod':1.93,'peace':2.65,'heart':2.78,'thanks':2.53,
           'wink':1.68,'look':3.6,'spin':2.7,'offer':3.02,'tip':2.24,
           'exhale':3.86,'listen':3.65,'rest':4.35,'focus':3.8,'distant':4.22}

def hold(start,full,leave,end,amount=1.):
    return [(start,0),(full,amount),(leave,amount),(end,0)]
def pulse(start,mid,end,amount):
    return [(start,0),(mid,amount),(end,0)]

def take(name,male):
    m=male
    s=1 if m else -1
    keys={}
    if name in HAND:
        keys.update(arm=hold(0,30,68,100),hand=hold(3,34,66,95),
                    arc=[(0,0),(14,1),(30,0),(68,0),(81,.89),(100,0)],
                    shoulder=[(0,0),(9,.81),(21,1.52),(32,.66),(60,.46),(77,.82),(96,0)])
    if name=='wave':
        # The elbow leads in, then the wrist. Let the fingers finish the
        # last small beat while the palm has already started to drop.
        keys.update(
            arm=hold(0,28,72,100), hand=hold(3,30,69,96),
            arc=[(0,0),(12,1),(28,0),(72,0),(85,.94),(100,0)],
            wrist=[(9,0),(22,4),(29,23),(40,-14),(50,22),(60,-9),(70,10),(84,-2),(94,0)],
            up=[(13,0),(23,6),(31,16),(41,6),(49,14),(58,5),(67,9),(77,-2),(88,0)],
            reach=[(12,0),(24,10),(36,17),(49,-1),(61,9),(74,1),(91,0)],
            flick=[(9,0),(19,-.08),(31,.32),(41,-.29),(52,.3),(62,-.24),(72,.117),(84,-.06),(92,0)],
            curl=[(4,0),(17,.24),(27,.03),(34,-.008),(44,.057),(53,-.011),(63,.07),(74,.13),(89,.14),(99,0)],
            pitch=[(3,0),(17,-1.77),(31,2.56),(45,.31),(62,1.5),(83,-.46),(100,0)],
            yaw=[(2,0),(22,3.5*s),(48,4.6*s),(82,1.1*s),(100,0)],
            roll=[(0,0),(16,1.24),(31,3.5),(49,2.36),(69,3.17),(96,0)],
            smile=[(2,0),(14,.091),(35,.217),(57,.228),(77,.178),(100,0)],
            dimple=hold(7,32,60,97,.079),brow=pulse(3,18,45,.118),gazeY=pulse(2,12,24,-2.4))
    elif name=='nod':
        keys.update(pitch=[(0,0),(12,-2.6),(29,10.41),(44,1.1),(58,6.4),(79,-1.18),(100,0)],
             roll=hold(0,27,60,99,-3.4),smile=hold(7,36,73,100,.208),dimple=hold(11,39,65,95,.088),
             blink=[(18,0),(22,.98),(24,1),(31,0)],gazeY=pulse(5,22,39,3.61))
    elif name=='peace':
        keys.update(wrist=[(0,0),(24,6),(39,-5),(59,-4),(74,4),(100,0)],
             up=pulse(23,34,63,8),reach=hold(18,36,58,87,17),
             flick=[(12,0),(32,-.09),(54,.027),(74,-.04),(93,0)],pitch=hold(5,34,71,100,1.76),
             roll=[(4,0),(28,6.78),(37,5.85),(69,6.66),(100,0)],
             smile=hold(9,30,69,98,.245),brow=hold(6,26,51,88,.078),dimple=pulse(12,46,94,.057))
    elif name=='heart':
        keys.update(wrist=pulse(18,46,74,-8.45),reach=[(12,0),(35,24),(46,38),(61,23),(82,0)],
            up=[(12,0),(32,13),(43,7),(56,14),(79,0)],flick=pulse(29,52,71,.13),
            pitch=[(6,0),(31,3.1),(43,2.6),(57,4.63),(92,0)],roll=hold(4,33,64,96,-2.9 if m else -4.01),
            smile=hold(8,32,74,100,.232),dimple=pulse(8,46,93,.079),
            gazeX=pulse(3,17,31,-5.7),gazeY=pulse(4,18,30,5.3))
    elif name=='thanks':
        keys.update(shoulder=[],pitch=[(6,0),(17,-.97),(38,12.02),(46,12.96),(56,11.81),(83,-.45),(100,0)],
            roll=hold(9,37,54,95,1.43),blink=hold(27,36,45,56,.954),
            smile=hold(0,21,82,100,.137),gazeY=hold(6,34,59,86,5.32))
    elif name=='wink':
        # Complete the eye closure before the peak of the smile, then
        # reopen through the recovery of the head tilt.
        keys.update(wink=hold(21,34,52,68),roll=[(0,0),(13,-.83),(36,6.91),(54,6.09),(86,-.53),(100,0)],
            smile=hold(6,38,64,99,.232),brow=hold(2,17,49,79,.119),dimple=hold(11,35,48,91,.119),
            pitch=pulse(14,39,74,1.84))
    elif name=='look':
        keys.update(yaw=[(5,0),(23,-21.72*s),(36,-19.7*s),(53,-20.1*s),(75,1*s),(100,0)],
            roll=hold(9,38,52,96,-5.1),pitch=pulse(14,46,88,-2.04),
            gazeX=hold(2,12,52,66,-15.1*s),smile=pulse(48,76,100,.202),
            blink=hold(58,60,61,65),brow=pulse(55,71,97,.089))
    elif name=='spin':
        keys.update(turn=[(0,0),(9,-.009),(22,.062),(45,.404),(67,.821),(89,1.003),(100,1)],
            yaw=[(2,0),(25,18.2),(43,9.7),(69,-17.9),(92,.6),(100,0)],
            roll=pulse(29,63,94,-4.3),smile=hold(4,25,78,99,.16),gazeX=[(1,0),(16,13),(43,1),(62,-11),(89,0)])
    elif name=='offer':
        keys.update(arm=hold(0,34,69,100),hand=hold(3,36,67,98),
             arc=[(0,0),(16,1),(34,0),(69,0),(84,.86),(100,0)],
             wrist=hold(19,43,61,92,17),up=[(3,0),(33,-15),(44,8.52),(56,-1.12),(68,2.88),(94,0)],
             reach=hold(12,41,57,88,24),flick=hold(14,42,64,91,.14),
             curl=[(2,0),(23,.38),(45,.11),(64,.15),(79,.29),(95,0)],
             yaw=[(4,0),(23,-12.36),(39,-8.32),(58,2.6),(83,2.16),(100,0)],
             pitch=pulse(3,27,57,7.32),gazeX=hold(1,14,33,51,-10.2),gazeY=pulse(2,24,46,7.87),
             smile=hold(21,51,79,100,.187),brow=pulse(38,53,76,.095))
    elif name=='tip':
        keys.update(arm=hold(0,31,61,100),hand=hold(2,30,56,94),
             arc=[(0,0),(13,1),(31,0),(61,0),(79,.87),(100,0)],
             wrist=[(8,0),(32,-11),(44,-14),(62,18),(70,36),(97,0)],
             reach=[(6,0),(34,3),(47,2),(67,38),(86,0)],up=pulse(49,66,85,18),
             flick=[(10,0),(31,.12),(47,.16),(64,-.07),(87,0)],
             curl=pulse(20,48,72,.041),pitch=pulse(18,43,69,5.39),roll=pulse(15,47,87,-4.86),
             smile=hold(12,34,74,99,.166),brow=pulse(3,16,31,.118))
    elif name=='listen':
        keys.update(yaw=hold(6,32,54,96,12.53*s),roll=pulse(8,51,92,5.4*s),
                    pitch=pulse(17,49,92,-2.46),gazeX=hold(1,13,58,74,9.6*s),
                    brow=pulse(11,32,64,.084),smile=pulse(38,69,99,.131))
    elif name=='focus':
        keys.update(yaw=hold(8,32,64,97,-8.6),pitch=hold(4,25,73,96,5.66),
                    gazeX=[(3,0),(14,-8),(37,-8),(40,3),(59,3),(63,-6),(83,0)],
                    gazeY=hold(3,17,68,85,7.63),brow=pulse(21,41,83,.068))
    elif name=='rest':
        keys.update(pitch=[(5,0),(33,-5.13),(64,-3.3),(87,1.86),(100,0)],
                    roll=hold(6,39,71,99,3.16),blink=hold(19,24,37,41,.98),
                    smile=pulse(24,60,94,.099))
    elif name=='exhale':
        keys.update(pitch=[(1,0),(23,-5.89),(38,-6.12),(79,4.29),(97,0)],
             roll=[(3,0),(26,-3.61),(66,3.78),(98,0)],blink=hold(27,31,52,56,.99),
             shoulder=[(3,0),(33,3.15),(44,3.12),(78,-1.93),(100,0)],
             smile=pulse(34,66,96,.12),gazeY=hold(4,24,47,87,-6.02))
    elif name=='distant':
        keys.update(yaw=hold(10,27,62,94,18.4*s),roll=hold(14,48,67,92,-3.6*s),
                    pitch=hold(10,31,62,95,-4.02),gazeX=hold(6,13,55,77,11*s),
                    gazeY=hold(4,14,58,74,-4.9),smile=pulse(37,62,87,.1),blink=hold(65,67,69,72))
    return keys

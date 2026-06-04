// index.js
const POPULATION_CLF = 4.0
const LEARNING_RATE = 0.1

Page({
  data: {
    pageMode: 'input',

    age: '',
    dose: '',
    realConcentration: '',

    frequencyOptions: ['\u4e00\u5929\u4e00\u6b21(qd)', '\u4e00\u5929\u4e24\u6b21(bid)', '\u4e00\u5929\u4e09\u6b21(tid)'],
    frequencyKeys: ['QD', 'BID', 'TID'],
    frequencyIndex: 0,

    liver_functionOptions: ['\u6b63\u5e38', '\u53d7\u635f'],
    liver_functionKeys: ['normal', 'poor'],
    liver_functionIndex: 0,

    co_medicationOptions: ['\u65e0\u8054\u5408\u7528\u836f(none)', '\u82ef\u59a5\u82f1(phenytoin)', '\u4e19\u620a\u9178\u94a0(valproate)'],
    co_medicationKeys: ['none', 'phenytoin', 'valproate'],
    co_medicationIndex: 0,

    trendPoints: [
      { date: '04-10', value: '5.1', left: 16, top: 70 },
      { date: '04-24', value: '6.2', left: 40, top: 56 },
      { date: '05-08', value: '7.8', left: 64, top: 38 },
      { date: '05-20', value: '8.6', left: 88, top: 26 }
    ]
  },

  onAge(e) {
    this.setData({ age: e.detail.value })
  },

  onDose(e) {
    this.setData({ dose: e.detail.value })
  },

  onRealConc(e) {
    this.setData({ realConcentration: e.detail.value })
  },

  onFrequencyChange(e) {
    this.setData({ frequencyIndex: Number(e.detail.value) })
  },

  onLiver_functionChange(e) {
    this.setData({ liver_functionIndex: Number(e.detail.value) })
  },

  onCo_medicationChange(e) {
    this.setData({ co_medicationIndex: Number(e.detail.value) })
  },

  backToInput() {
    this.setData({ pageMode: 'input' })
  },

  doCalculate() {
    const ageValue = Number(this.data.age)
    const doseValue = Number(this.data.dose)
    const realInput = this.data.realConcentration
    const hasRealConcentration = realInput !== '' && realInput !== null && realInput !== undefined
    const realValue = Number(realInput)

    if (!Number.isFinite(ageValue) || ageValue <= 0 || !Number.isFinite(doseValue) || doseValue <= 0) {
      wx.showToast({
        title: '\u8bf7\u8f93\u5165\u6709\u6548\u7684\u5e74\u9f84\u548c\u5355\u6b21\u5242\u91cf',
        icon: 'none'
      })
      return
    }

    if (hasRealConcentration && (!Number.isFinite(realValue) || realValue <= 0)) {
      wx.showToast({
        title: '\u8bf7\u8f93\u5165\u6709\u6548\u7684\u68c0\u6d4b\u6d53\u5ea6',
        icon: 'none'
      })
      return
    }

    const frequency = this.data.frequencyKeys[this.data.frequencyIndex]
    const liverFunction = this.data.liver_functionKeys[this.data.liver_functionIndex]
    const coMedication = this.data.co_medicationKeys[this.data.co_medicationIndex]

    const clf = this.initialCLF(ageValue, liverFunction, coMedication)
    const tau = this.getTau(frequency)
    const predicted = this.predictConcentration(doseValue, clf, tau)

    const displayConcentration = hasRealConcentration ? realValue : predicted
    const error = hasRealConcentration ? this.calculateError(realValue, predicted) : 0
    const newClf = hasRealConcentration ? this.updateCLF(clf, error) : clf
    const riskResult = this.getRiskResult(displayConcentration, newClf)
    const riskClass = this.getRiskClass(riskResult.level)
    const now = new Date()
    const detectionTime = `${now.getFullYear()}-${this.pad(now.getMonth() + 1)}-${this.pad(now.getDate())} ${this.pad(now.getHours())}:${this.pad(now.getMinutes())}`

    this.setData({
      pageMode: 'result',
      predicted: predicted.toFixed(2),
      displayConcentration: displayConcentration.toFixed(1),
      error: error.toFixed(2),
      newClf: newClf.toFixed(2),
      riskLevel: riskResult.level,
      riskClass,
      resultTitle: riskResult.title,
      resultDescription: riskResult.description,
      trendTitle: riskResult.trendTitle,
      trendDescription: riskResult.trendDescription,
      recommendation: riskResult.recommendation,
      detectionTime
    })
  },

  initialCLF(age, liverFunction, coMedication) {
    let clf = POPULATION_CLF

    if (age > 65) {
      clf *= 0.85
    }

    if (liverFunction === 'poor') {
      clf *= 0.7
    }

    if (coMedication === 'phenytoin') {
      clf *= 1.2
    } else if (coMedication === 'valproate') {
      clf *= 0.85
    }

    return this.roundTo(clf, 2)
  },

  getTau(frequency) {
    if (frequency === 'BID') {
      return 12
    }

    if (frequency === 'TID') {
      return 8
    }

    if (frequency === 'QD') {
      return 24
    }

    return 12
  },

  predictConcentration(dose, clf, tau) {
    return this.roundTo(dose / (clf * tau), 2)
  },

  calculateError(realValue, predictedValue) {
    return this.roundTo(realValue - predictedValue, 2)
  },

  updateCLF(clfOld, error) {
    const updatedClf = clfOld * (1 - LEARNING_RATE * error)
    return this.roundTo(Math.max(0.1, updatedClf), 2)
  },

  getRiskClass(riskLevel) {
    if (riskLevel === 'HIGH') {
      return 'risk-high'
    }

    if (riskLevel === 'LOW' || riskLevel === 'ACCUMULATION') {
      return 'risk-warning'
    }

    return 'risk-normal'
  },

  getRiskResult(concentration, clf) {
    if (concentration < 4) {
      return {
        level: 'LOW',
        title: '\u6d53\u5ea6\u4f4e\u4e8e\u6709\u6548\u8303\u56f4',
        description: '\u5f53\u524dCBZ\u6d53\u5ea6\u4f4e\u4e8e\u6cbb\u7597\u8303\u56f4\uff0c\u5efa\u8bae\u7ed3\u5408\u4f9d\u4ece\u6027\u4e0e\u7ed9\u836f\u65b9\u6848\u8fdb\u4e00\u6b65\u8bc4\u4f30\u3002',
        trendTitle: '\u6d53\u5ea6\u504f\u4f4e',
        trendDescription: '\u7cfb\u7edf\u63d0\u793a\u5f53\u524d\u6d53\u5ea6\u53ef\u80fd\u4e0d\u8db3\uff0c\u5efa\u8bae\u52a0\u5f3aTDM\u76d1\u6d4b\u3002',
        recommendation: '\u5efa\u8bae\u590d\u6838\u7528\u836f\u4f9d\u4ece\u6027\uff0c\u5e76\u6309\u533b\u5631\u8bc4\u4f30\u662f\u5426\u9700\u8981\u8c03\u6574\u5242\u91cf\u3002'
      }
    }

    if (concentration > 12) {
      return {
        level: 'HIGH',
        title: '\u6d53\u5ea6\u9ad8\u4e8e\u6709\u6548\u8303\u56f4',
        description: '\u5f53\u524dCBZ\u6d53\u5ea6\u9ad8\u4e8e\u6cbb\u7597\u8303\u56f4\uff0c\u53ef\u80fd\u5b58\u5728\u4e0d\u826f\u53cd\u5e94\u98ce\u9669\u3002',
        trendTitle: '\u6d53\u5ea6\u504f\u9ad8',
        trendDescription: '\u7cfb\u7edf\u63d0\u793a\u6d53\u5ea6\u8d85\u8fc7\u5efa\u8bae\u8303\u56f4\uff0c\u5efa\u8bae\u53ca\u65f6\u590d\u67e5\u5e76\u8fdb\u884c\u98ce\u9669\u8bc4\u4f30\u3002',
        recommendation: '\u5efa\u8bae\u5c3d\u5feb\u8054\u7cfb\u533b\u751f\uff0c\u7ed3\u5408\u75c7\u72b6\u4e0e\u590d\u6d4b\u7ed3\u679c\u8c03\u6574\u6cbb\u7597\u65b9\u6848\u3002'
      }
    }

    if (clf < 3) {
      return {
        level: 'ACCUMULATION',
        title: '\u6d53\u5ea6\u5904\u4e8e\u6709\u6548\u8303\u56f4',
        description: '\u5f53\u524dCBZ\u6d53\u5ea6\u5904\u4e8e\u6cbb\u7597\u8303\u56f4\u5185\uff0c\u4f46\u6e05\u9664\u7387\u504f\u4f4e\uff0c\u9700\u5173\u6ce8\u84c4\u79ef\u98ce\u9669\u3002',
        trendTitle: '\u8f7b\u5ea6\u4ee3\u8c22\u504f\u6162',
        trendDescription: '\u7cfb\u7edf\u63d0\u793a\u53ef\u80fd\u5b58\u5728\u4ee3\u8c22\u901f\u5ea6\u51cf\u6162\u8d8b\u52bf\uff0c\u5efa\u8bae\u5b9a\u671f\u76d1\u6d4b\u3002',
        recommendation: '\u5efa\u8bae\u5b9a\u671f\u590d\u6d4b\uff0c\u6301\u7eed\u5173\u6ce8\u6d53\u5ea6\u53d8\u5316\uff0c\u786e\u4fdd\u7528\u836f\u5b89\u5168\u6709\u6548\u3002'
      }
    }

    return {
      level: 'NORMAL',
      title: '\u6d53\u5ea6\u5904\u4e8e\u6709\u6548\u8303\u56f4',
      description: '\u5f53\u524dCBZ\u6d53\u5ea6\u5904\u4e8e\u6cbb\u7597\u8303\u56f4\u5185\uff0c\u6cbb\u7597\u6548\u679c\u826f\u597d\u3002',
      trendTitle: '\u4ee3\u8c22\u8d8b\u52bf\u7a33\u5b9a',
      trendDescription: '\u7cfb\u7edf\u63d0\u793a\u5f53\u524d\u6d53\u5ea6\u53d8\u5316\u5e73\u7a33\uff0c\u53ef\u7ee7\u7eed\u89c4\u5f8b\u76d1\u6d4b\u3002',
      recommendation: '\u5efa\u8bae\u5b9a\u671f\u590d\u6d4b\uff0c\u6301\u7eed\u5173\u6ce8\u6d53\u5ea6\u53d8\u5316\uff0c\u786e\u4fdd\u7528\u836f\u5b89\u5168\u6709\u6548\u3002'
    }
  },

  roundTo(value, digits) {
    const factor = 10 ** digits
    return Math.round((value + Number.EPSILON) * factor) / factor
  },

  pad(value) {
    return String(value).padStart(2, '0')
  }
})
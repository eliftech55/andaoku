import React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  Target,
  Route,
  Activity,
  BookOpen,
  BarChart3,
  Flag,
  ArrowRight,
  ShieldCheck,
  CheckCircle,
  Zap,
  Eye,
  BrainCircuit,
  Compass,
  LineChart,
  GraduationCap,
  Settings,
  Sparkles,
} from "lucide-react";

const platformFeatures = [
  { title: "Başlangıç Seviye Tespiti", icon: Target, desc: "Okuma hızınızı (WPM) ve okuduğunu anlama düzeyinizi ayrı ayrı ölçen başlangıç değerlendirmesiyle size uygun bir öğrenme rotası oluşturulur." },
  { title: "Okuma Laboratuvarı", icon: BookOpen, desc: "Standart metin, kelime gruplarıyla blok okuma ve RSVP flaş gösterim yöntemlerini deneyebilir; okuma hızınızı ve anlama oranınızı birlikte takip edebilirsiniz." },
  { title: "Görsel Dikkat ve Göz Egzersizleri", icon: Eye, desc: "Görsel dikkat matrisi, hareketli hedef takibi ve sakkadik bakış çalışmalarıyla tarama, odaklanma ve el-göz koordinasyonu becerilerinizi geliştirin." },
  { title: "Hızlı Kelime Tanıma ve Akıcılık", icon: Zap, desc: "RSVP çalışmaları ve ritim egzersizleriyle kelimeleri daha hızlı tanıyın, gereksiz geriye dönüşleri azaltın ve dengeli bir okuma temposu geliştirin." },
  { title: "Derinlemesine Anlama", icon: BrainCircuit, desc: "Ana fikir, yardımcı düşünce, neden-sonuç ilişkisi ve çıkarım yapma sorularıyla hız kazanırken metnin anlamını koruyun." },
  { title: "Modüllerle Kademeli İlerleme", icon: CheckCircle, desc: "Bireysel kullanıcılar modüllerde ön koşulları sırayla tamamlar. Bir sonraki modülün açılması için başarı oranının en az %75 olması gerekir." },
  { title: "Kişiselleştirilmiş Öğrenme Rotası", icon: Compass, desc: "Kural tabanlı öneri sistemi, güçlü ve gelişime açık becerilerinize göre sıradaki etkinlik ve modül için yönlendirme sunar." },
  { title: "Gelişim Grafikleri ve Beceri Takibi", icon: LineChart, desc: "Tamamlanan seansları, WPM değerlerini, anlama puanlarını ve becerilerdeki ilerlemenizi panelden izleyin." },
  { title: "Öğretmen ve Sınıf Yönetimi", icon: GraduationCap, desc: "Öğretmenler sınıf oluşturabilir; öğrencilere metin, egzersiz veya modül atayabilir ve öğrencilerin sonuçlarını takip edebilir." },
  { title: "Profil ve Okuma Tercihleri", icon: Settings, desc: "Profil bilgilerinizi ve okuma ekranı tercihlerinizi yazı boyutu ve tema seçenekleriyle kişiselleştirin." },
  { title: "Bilimsel Gelişim Yaklaşımı", icon: Sparkles, desc: "Platform, hızlı okumayı yalnızca hız göstergesi olarak değil; anlama, kavrama ve sürdürülebilir okuma alışkanlığıyla birlikte ele alır." },
];

export default function NasilCalisirPage() {
  const steps = [
    {
      num: "01",
      title: "Başlangıç Değerlendirmesi",
      icon: Target,
      desc: "Platforma katıldığınızda başlangıç seviyenize uygun bir metinle ilk okuma seansınızı yaparsınız. Sistem kelime sayısını, başlangıç-bitiş süresini ve ardından yöneltilen çoktan seçmeli anlama sorularını değerlendirerek ham WPM ve anlama yüzdenizi tespit eder.",
      notes: "Hız ve anlama bağımsız olarak ölçülür. Başlangıç puanı, sonraki tüm gelişiminizin referans noktasıdır.",
    },
    {
      num: "02",
      title: "Kişisel Öğrenme Yolunun Oluşturulması",
      icon: Route,
      desc: "Ölçüm sonuçlarınıza göre kural tabanlı öneri motorumuz size özel bir eğitim rotası çizer. Eğer anlama oranınız yüksek fakat hızınız düşükse blok okuma ve görsel tarama modüllerine; hızınız yüksek fakat anlama puanınız düşükse ana fikir ve çıkarım modüllerine öncelik verilir.",
      notes: "Sistem sabit bir kalıbı herkese zorunlu kılmaz; zayıf ve güçlü yönlerinize göre şekillenir.",
    },
    {
      num: "03",
      title: "Aşamalı Etkinlikler",
      icon: Activity,
      desc: "Göz kaslarını esneten görsel dikkat matrisleri, anlık beliren flaş kelimeler (RSVP) ve ikili/üçlü kelime gruplarını algılama alıştırmalarıyla gözün satır üzerindeki sıçrama (saccade) becerisi sistematik olarak geliştirilir.",
      notes: "Göz hareketlerinin doğrudan ekran üzerinden kusursuz ölçüldüğü iddia edilmez; hedef odaklanma ve tarama refleksini güçlendirmektir.",
    },
    {
      num: "04",
      title: "Okuma ve Anlama Çalışmaları",
      icon: BookOpen,
      desc: "Geliştirilen tarama becerileri gerçek edebi, bilgilendirici ve akademik metinler üzerinde denenir. Kullanıcı metni okurken duraklatma, devam etme ve yazı tipi/satır aralığı gibi ergonomik tercihlerini yönetebilir.",
      notes: "Her okuma seansı, metin yapısına uygun anlama sorularıyla doğrulanır.",
    },
    {
      num: "05",
      title: "İlerleme Ölçümü ve Analiz",
      icon: BarChart3,
      desc: "Her çalışma oturumu Firestore veritabanına kaydedilir. Kullanıcı gelişim panelinde okuma hızı ve anlama puanının zaman içindeki grafiklerini inceler. Öğretmenler de sınıflarındaki öğrencilerin gelişim eğrilerini tek panelden izleyebilir.",
      notes: "Zorluk seviyeleri farklı metinlerin doğrudan karşılaştırılmasının sınırlılıkları raporlarda açıkça belirtilir.",
    },
    {
      num: "06",
      title: "Yeni Hedeflerin Belirlenmesi",
      icon: Flag,
      desc: "Modül tamamlandıkça bir sonraki modülün kilidi açılır. Ara ve son değerlendirmelerle kalıcı öğrenme takip edilir; öğrenciye yeni ve daha zorlu metin hedefleri sunulur.",
      notes: "Tek bir ölçümden kalıcı başarı sonucu çıkarılmaz; süreklilik ve istikrar esas alınır.",
    },
  ];

  return (
    <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12 max-w-5xl space-y-16">
      <div className="text-center space-y-4">
        <Badge variant="amber">Öğrenme Metodolojisi</Badge>
        <h1 className="text-4xl sm:text-5xl font-extrabold font-serif text-charcoal">
          AndaOku Nasıl Çalışır?
        </h1>
        <p className="text-base text-charcoal-muted max-w-2xl mx-auto leading-relaxed">
          Platformumuz, bilimsel olarak kanıtlanmamış abartılı başarı vaatleri yerine; bilişsel psikoloji, görsel dikkat ve ölçme-değerlendirme standartlarına dayalı 6 adımlı bir yaklaşım benimser.
        </p>
      </div>

      {/* 6 Adım Listesi */}
      <div className="space-y-8">
        {steps.map((s, idx) => {
          const Icon = s.icon;
          return (
            <Card key={idx} className="border-sage-200 overflow-hidden hover:border-brand-500 transition-colors">
              <div className="p-6 sm:p-8 flex flex-col md:flex-row gap-6 items-start">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 font-mono text-xl font-bold">
                  {s.num}
                </div>
                <div className="space-y-3 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xl font-bold font-serif text-charcoal flex items-center gap-2">
                      <Icon className="h-5 w-5 text-amber-600" />
                      {s.title}
                    </h3>
                  </div>
                  <p className="text-sm text-charcoal-muted leading-relaxed">{s.desc}</p>
                  <div className="p-3 rounded-xl bg-ivory-warm border border-sage-200 text-xs text-charcoal-muted flex items-start gap-2">
                    <CheckCircle className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span><strong>Pedagojik Not:</strong> {s.notes}</span>
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <section className="space-y-6">
        <div className="text-center space-y-3">
          <Badge variant="amber">Platformun Temel Özellikleri</Badge>
          <h2 className="text-3xl sm:text-4xl font-extrabold font-serif text-charcoal">
            Öğrenme Yolculuğunuz İçin Bütünleşik Araçlar
          </h2>
          <p className="text-sm text-charcoal-muted max-w-3xl mx-auto leading-relaxed">
            AndaOku; okuma hızı, görsel dikkat, akıcılık ve anlama becerilerini tek bir öğrenme akışında bir araya getirir.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {platformFeatures.map((feature) => {
            const Icon = feature.icon;
            return (
              <Card key={feature.title} className="border-sage-200 hover:shadow-md transition-shadow">
                <CardHeader>
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 mb-2">
                    <Icon className="h-5 w-5" />
                  </div>
                  <CardTitle className="text-lg font-bold font-serif">{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-charcoal-muted leading-relaxed">{feature.desc}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Bilimsel Dürüstlük Çerçevesi */}
      <div className="rounded-3xl bg-sage-50 border border-sage-200 p-8 space-y-3">
        <div className="flex items-center gap-2 text-brand-900 font-bold text-base">
          <ShieldCheck className="h-5 w-5 text-brand-700" />
          <span>AndaOku Bilimsel Sorumluluk İlkeleri</span>
        </div>
        <p className="text-xs sm:text-sm text-charcoal leading-relaxed">
          AndaOku olarak '1 haftada 10 kat hızlı okuma' gibi gerçek dışı ve akademik temeli bulunmayan iddialarda bulunmuyoruz. Okuma hızı, bireyin kelime haznesi, metnin kavramsal yoğunluğu ve okuma amacı ile doğrudan ilişkilidir. Hedefimiz, bireyin gereksiz göz duraklamalarını azaltması, metin yapısını daha iyi kavraması ve okuduğunu derinlemesine anlamasıdır.
        </p>
      </div>

      {/* Başlama Çağrısı */}
      <div className="text-center pt-4">
        <Link href="/kayit">
          <Button size="lg" variant="primary" className="px-8 font-bold">
            Başlangıç Değerlendirmenizi Yapın
            <ArrowRight className="ml-2 h-5 w-5" />
          </Button>
        </Link>
      </div>
    </div>
  );
}

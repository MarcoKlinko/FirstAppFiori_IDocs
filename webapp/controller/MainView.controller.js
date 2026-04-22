sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (Controller, JSONModel, MessageToast, MessageBox) {
    "use strict";

    return Controller.extend("com.duhamel.project3.controller.MainView", {

        // ====================== INIT ======================
        onInit: function () {
    var oModel = new JSONModel({
        bukrs:   "",
        vendor:  "",
        ekorg:   "",
        ekgrp:   "",
        doctype: "",
        to_control: {
            parener_profiles: "SYSTEM_RMD",
            partenr_type:     "LS",
            port:             "A000000001",
            direction:        "2",
            segmentheader:    "ZCDE_HEADER1_RMD",
            segmentitems:     "ZCDE_ITEM1_RMD",
            message_types:    "ZPORDC101_RMD",
            idoc_types:       "ZPORDC1_RMD"
        },
        item: {
            poste:    "",
            material: "",
            plant:    "",
            quantity: ""
        }
    });

    this.getView().setModel(oModel);
    this.getView().bindElement("/");

    if (!this.getOwnerComponent().getModel("idocModel")) {
        var oIdocModel = new JSONModel({ IdocList: [] });
        this.getOwnerComponent().setModel(oIdocModel, "idocModel");
    }
},

        // ====================== NAVIGATION ======================
        onNavToIdocList: function () {
            this.getOwnerComponent().getRouter().navTo("IdocList");
        },

        // ====================== VALIDATION ÉTAPE HEADER ======================
        onHeaderLiveChange: function () {
            var oModel   = this.getView().getModel();
            var sBukrs   = oModel.getProperty("/bukrs")   || "";
            var sVendor  = oModel.getProperty("/vendor")  || "";
            var sDoctype = oModel.getProperty("/doctype") || "";

            var bValid = sBukrs.trim()   !== ""
                      && sVendor.trim()  !== ""
                      && sDoctype.trim() !== "";

            var oWizard = this.byId("idocWizard");
            var oStep   = this.byId("stepHeader");

            if (oWizard && oStep) {
                // Le bouton "Suivant" reste toujours accessible
                // Valider l'étape par défaut pour ne pas bloquer la navigation
                oWizard.validateStep(oStep);
            }
        },

        // ====================== ANNULER ======================
        onCancel: function () {
            MessageBox.confirm("Voulez-vous annuler la création ?", {
                title: "Confirmation",
                actions: [MessageBox.Action.YES, MessageBox.Action.NO],
                onClose: function (sAction) {
                    if (sAction === MessageBox.Action.YES) {
                        this.onReset();
                    }
                }.bind(this)
            });
        },

        // ====================== CRÉER L'IDOC ======================
        onCreateIDoc: function () {
            var oView   = this.getView();
            var oModel  = oView.getModel();
            var oData   = oModel.getData();

            // Double vérification des champs obligatoires
            if (!oData.bukrs || !oData.vendor || !oData.doctype) {
                MessageBox.error("Veuillez remplir tous les champs obligatoires.");
                return;
            }

            var oODataModel = this.getOwnerComponent().getModel();

            console.log("oData",oData);
            

            var oPayload = {
                Bukrs:   oData.bukrs,
                Vendor:  oData.vendor,
                Ekorg:   oData.ekorg   || "",
                Ekgrp:   oData.ekgrp   || "",
                Doctype: oData.doctype,

                To_Control: {
                    MessageTypes:     oData.to_control.message_types,
                    IdocTypes:        oData.to_control.idoc_types,
                    PartenrType:      oData.to_control.partenr_type,
                    PartenerProfiles: oData.to_control.parener_profiles,
                    Direction : oData.to_control.direction,
                    Port : oData.to_control.port,
                    Segmentheader : oData.to_control.segmentheader,
                    Segmentitems : oData.to_control.segmentitems


                },

                To_Item: [{
                    Ebelp: oData.item.poste    || "",
                    Matnr: oData.item.material || "",
                    Ewerk: oData.item.plant    || "",
                    Bstmg: oData.item.quantity || "0"
                }]
            };

            console.log("Payload envoyé:", JSON.stringify(oPayload));
            MessageToast.show("Création de l'IDoc en cours...");

            oODataModel.create("/HEADER_POSet", oPayload, {
                success: function (oResponse) {
                    console.log("Réponse création:", oResponse);

                    MessageBox.success(
                        "IDoc créé avec succès !",
                        {
                            actions: [MessageBox.Action.OK],
                            onClose: function () {
                                // Réinitialiser et aller voir la liste
                                this.onReset();
                                this.getOwnerComponent().getRouter().navTo("IdocList");
                            }.bind(this)
                        }
                    );
                }.bind(this),

                error: function (oError) {
                    // Erreur 500 = backend a peut-être créé l'IDoc
                    // mais n'a pas retourné les données
                    if (oError.statusCode === "500" || oError.statusCode === 500) {
                        MessageBox.warning(
                            "L'IDoc a peut-être été créé mais le backend\n" +
                            "n'a pas retourné de confirmation.\n\n" +
                            "Vérifiez dans la liste des IDocs (statut 53).",
                            {
                                actions: [MessageBox.Action.OK],
                                onClose: function () {
                                    this.getOwnerComponent().getRouter().navTo("IdocList");
                                }.bind(this)
                            }
                        );
                    } else {
                        var sMsg = "Erreur lors de la création.";
                        try {
                            var oBody = JSON.parse(oError.responseText);
                            sMsg = oBody.error.message.value || sMsg;
                        } catch (e) {}
                        MessageBox.error(sMsg);
                        console.error("OData error:", oError);
                    }
                }.bind(this)
            });
        },

        // ====================== RÉINITIALISER ======================
        onReset: function () {
            // Remettre le wizard à l'étape 1
            var oWizard    = this.byId("idocWizard");
            var oStepHeader = this.byId("stepHeader");

            if (oWizard && oStepHeader) {
                oWizard.discardProgress(oStepHeader);
                oWizard.invalidateStep(oStepHeader);
            }

            // Remettre les données à zéro
            this.getView().getModel().setData({
                bukrs:   "",
                vendor:  "",
                ekorg:   "",
                ekgrp:   "",
                doctype: "",
                to_control: {
                    message_types:    "ZPORDC101_RMD",
                    idoc_types:       "ZPORDC1_RMD",
                    partenr_type:     "LS",
                    parener_profiles: "SYSTEM_RMD"
                },
                item: {
                    poste:    "",
                    material: "",
                    plant:    "",
                    quantity: ""
                }
            });

            MessageToast.show("Formulaire réinitialisé");
        }
    });
});